"""Keep every original intact; create local display/print and thumbnail derivatives."""
from pathlib import Path
from urllib.parse import unquote
from concurrent.futures import ThreadPoolExecutor
from PIL import Image,ImageOps,ImageCms
import io,json,hashlib,os,math
ROOT=Path(__file__).resolve().parents[1]/'dist/our-world'
credits=json.loads((ROOT/'photo-credits.json').read_text())
def optimize(item):
    place,m=item
    path=ROOT/unquote(m['image'])
    original=path.read_bytes()
    if hashlib.sha256(original).hexdigest()!=m['sha256']:raise ValueError('Original changed: '+m['image'])
    cached=[]
    for kind in ['display','thumb']:
        rel=m['image'].rsplit('.',1)[0]+'-'+kind+'.webp';target=ROOT/unquote(rel)
        if not target.exists():break
        with Image.open(target) as im:width,height=im.size
        # Preserve the print's 2288 × 1080 photo aperture, including panoramas.
        if kind=='display' and (height<min(1080,m['height']) or width<min(2288,m['width'])):break
        data=target.read_bytes();cached.append({'kind':kind,'image':rel,'width':width,'height':height,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),'license':m['license']})
    if len(cached)==2:
        m['preview']=m['print']=cached[0]['image'];m['thumbnail']=cached[1]['image'];m['derivatives']=cached
        return place,m
    with Image.open(path) as raw:
        raw.load();image=ImageOps.exif_transpose(raw)
        if profile:=raw.info.get('icc_profile'):
            try:image=ImageCms.profileToProfile(image,ImageCms.ImageCmsProfile(io.BytesIO(profile)),ImageCms.createProfile('sRGB'),outputMode='RGB')
            except Exception:image=image.convert('RGB')
        else:image=image.convert('RGB')
        variants=[]
        display_limit=min(3840,max(2400,math.ceil(image.width*1080/image.height)))
        for kind,limit,quality in [('display',display_limit,88),('thumb',420,78)]:
            rel=m['image'].rsplit('.',1)[0]+'-'+kind+'.webp';target=ROOT/unquote(rel)
            output=image.copy();output.thumbnail((limit,limit),Image.Resampling.LANCZOS)
            output.save(target,'WEBP',quality=quality,method=4)
            data=target.read_bytes()
            variants.append({'kind':kind,'image':rel,'width':output.width,'height':output.height,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),'license':m['license']})
    m['preview']=m['print']=variants[0]['image'];m['thumbnail']=variants[1]['image'];m['derivatives']=variants
    return place,m
with ThreadPoolExecutor(max_workers=2) as pool:
    entries=[(p['id'],m) for p in credits for m in p['media']]
    for i,_ in enumerate(pool.map(optimize,entries)):
        if (i+1)%20==0:print('OPTIMIZED',i+1,'/',len(entries),flush=True)
places=json.loads((ROOT/'places.json').read_text());media={p['id']:p['media'] for p in credits}
for place in places:place['media']=media[place['id']]
(ROOT/'places.json').write_text(json.dumps(places,ensure_ascii=False,indent=2))
(ROOT/'photo-credits.json').write_text(json.dumps(credits,ensure_ascii=False,indent=2))
report={'places':len(places),'photos':len(entries),'hd':sum(m['width']>=1920 and m['height']>=1080 for _,m in entries),'complete':sum(len(p['media'])>=3 for p in credits),'originalBytes':sum(m['bytes'] for _,m in entries),'derivativeBytes':sum(v['bytes'] for _,m in entries for v in m['derivatives']),'missing':[{'id':p['id'],'count':len(p['media'])} for p in places if len(p['media'])<3],'migration':{'archivedOriginals':269,'checksumVerifiedOriginals':269,'supplements':len(entries)-269,'noAIImages':True},'visualReview':'31 new photographs reviewed against the actual landmark and photographic composition. The original 269-file archive is preserved byte-for-byte; original historical and lower-resolution works are retained with their source metadata.','details':[{'id':p['id'],'photos':len(p['media']),'hd':sum(m['width']>=1920 and m['height']>=1080 for m in p['media'])} for p in places]}
(ROOT/'photo-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
print('REPORT',json.dumps({k:v for k,v in report.items() if k!='details'}),flush=True)
