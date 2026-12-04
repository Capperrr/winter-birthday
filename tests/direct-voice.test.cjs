const test = require('node:test');
const assert = require('node:assert/strict');
const { createVoiceHandler } = require('../tools/winter-voice/direct-voice.cjs');
const bytes = Buffer.from(Array.from({length:1024}, (_,i) => i % 256));

function response(handler, method='GET', headers={}) {
  const res = {
    headers: {}, status: 0, body: undefined,
    setHeader(name,value) {this.headers[name.toLowerCase()]=value;},
    writeHead(status,values={}) {this.status=status;for(const [k,v] of Object.entries(values))this.setHeader(k,v);return this;},
    end(body) {this.body=body;return this;}
  };
  handler({method,headers},res);
  return res;
}
const make = () => createVoiceHandler({readRecording:()=>bytes});

test('an ordinary listener can GET or HEAD the complete audio without cookies or tokens', () => {
  const handler=make(), full=response(handler), head=response(handler,'HEAD');
  assert.equal(full.status,200);assert.deepEqual(full.body,bytes);
  assert.equal(full.headers['content-type'],'audio/mp4');
  assert.equal(full.headers['content-length'],1024);
  assert.equal(full.headers['accept-ranges'],'bytes');
  assert.equal(full.headers['set-cookie'],undefined);
  assert.equal(head.status,200);assert.equal(head.headers['content-length'],1024);assert.equal(head.body,undefined);
});
test('Safari can request the first bytes, the M4A metadata at the end, and open-ended ranges', () => {
  const handler=make();
  for(const [range,start,end] of [['bytes=0-1',0,1],['bytes=-20',1004,1023],['bytes=1000-',1000,1023],['bytes=1000-9999',1000,1023]]){
    const r=response(handler,'GET',{range});
    assert.equal(r.status,206);assert.equal(r.headers['content-range'],`bytes ${start}-${end}/1024`);
    assert.equal(r.headers['content-length'],end-start+1);assert.deepEqual(r.body,bytes.subarray(start,end+1));
  }
});
test('invalid or multipart ranges are rejected without exposing extra data', () => {
  for(const range of ['bytes=1024-','bytes=-0','bytes=5-1','bytes=0-1,4-5','bytes=999999999999999999999999-','invalid']){
    const r=response(make(),'GET',{range});assert.equal(r.status,416);assert.equal(r.headers['content-range'],'bytes */1024');assert.equal(r.body,undefined);
  }
});
test('ETag and If-Range support seeking without serving a mismatched partial response', () => {
  const handler=make(), etag=response(handler).headers.etag;
  assert.equal(response(handler,'GET',{'if-none-match':etag}).status,304);
  assert.equal(response(handler,'GET',{range:'bytes=0-1','if-range':etag}).status,206);
  const stale=response(handler,'GET',{range:'bytes=0-1','if-range':'"old"'});
  assert.equal(stale.status,200);assert.deepEqual(stale.body,bytes);
});
test('the service reads the single recording once, while rejecting write methods', () => {
  let reads=0;const handler=createVoiceHandler({readRecording:()=>{reads++;return bytes;}});
  response(handler);response(handler,'HEAD');response(handler,'GET',{range:'bytes=0-1'});assert.equal(reads,1);
  assert.equal(response(handler,'POST').status,405);assert.equal(reads,1);
});
test('a missing recording produces a retryable error, never a private-link prompt', () => {
  const r=response(createVoiceHandler({readRecording:()=>{throw Error('missing');}}));
  assert.equal(r.status,503);assert.ok(!r.body.includes('私人'));assert.ok(!r.body.includes('missing'));
});
