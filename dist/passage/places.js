const stops = [
    { key:'dazhou', label:'四川达州', chapter:'FAMILIAR DAYS', period:'四川达州', title:'从你熟悉的街区开始。', fact:'', photo:'dazhou', caption:'达州 · 城市资料影像（非具体街区）', credit:'Nyx Ning · CC BY-SA 3.0', prose:'在你的小时候，这座城市就已经在陪着你。我非常期待有一天能够跟着你走到四川达州，听你分享你曾经在那里的生活。', question:'如果有一天我和你一起到了四川达州，你想带我从哪里开始走？', english:'I wish I could have walked beside you.' },
    { key:'school', label:'初中和高中', chapter:'BEFORE WE MET', period:'初中和高中 · 四川达州', title:'新达一中（达州一中）', fact:'', photo:'school', caption:'达州一中 · 校门', credit:'珍藏影像', prose:'感谢张琪茹的陪伴，感谢身边所有人对你的陪伴。感谢你的坚韧与勇敢，也感谢呈现在我面前那个有生命力、保持积极乐观、阳光明媚的你。', question:'如果回到初中或高中的某一天，你最想给我讲什么故事？放学要跟我一起散步吗？', english:'I would love to know the girl you were.' },
    { key:'chongqing', label:'南岸', chapter:'A WIDER WORLD', period:'本科 · 重庆', title:'重庆工商大学', fact:'南岸校区', photo:'chongqing', caption:'重庆工商大学 · 南岸校区正门', credit:'不可思议的诚 · CC BY-SA 4.0', prose:'我好像也不太了解这个时期的你。那个还没有遇见我的你，会是什么样的呢？在我眼里，你一直是明媚而向上的。如果现在的我回到那时候认识你，我想，我也一定会欣赏你吧。', question:'大学四年的日子里，有没有一段路你想和我一起走？', english:'I think I would have admired you even then.' },
    { key:'southampton', label:'南安普顿', chapter:'ACROSS THE SEA', period:'硕士 · 英国南安普顿', title:'南安普顿大学', fact:'University of Southampton', photo:'southampton', caption:'南安普顿大学 · Highfield 校区影像', credit:'Roger Davies · CC BY-SA 2.0', prose:'后来，你走到了南安普顿。在今年，我跟你一起也走到了南安普顿。读书之外的日子，你热爱生活，带着好奇心去探索这个世界。我想听你慢慢讲。我总在你的照片里看见充满了生命力的你，这让我很是喜欢。', question:'在南安普顿，哪一片、哪一天的天空最让你想念？', english:'Somehow, our paths led us here together.' },
    { key:'qide', label:'相遇', chapter:'WHERE OUR STORY BEGAN', period:'相遇 · 深圳南山', title:'天利名城 · 启德', fact:'你来到深圳工作的地方，也是我认识你的地方', photo:'together', caption:'深圳 · 夜色里的街景', credit:'珍藏影像', prose:'走到这里，终于也是我在场的一页。毕业后的这两年，你来到深圳工作，也是在这里我认识了你。从相遇这一页开始，想和你一起走到 destination。', question:'如果把我们相遇的日子留在这一页，你最想写下哪一个瞬间？', english:'Of all the places, I am glad I met you here.' }
  ];
const credits = [
  {
    "id": "dazhou",
    "file": "journey-dazhou.webp",
    "mobile_file": "journey-dazhou-small.webp",
    "title": "四川 达州市-廊桥 - panoramio.jpg",
    "author": "Nyx Ning",
    "source_url": "https://commons.wikimedia.org/wiki/File:%E5%9B%9B%E5%B7%9D_%E8%BE%BE%E5%B7%9E%E5%B8%82-%E5%BB%8A%E6%A1%A5_-_panoramio.jpg",
    "license": "CC BY-SA 3.0",
    "license_url": "https://creativecommons.org/licenses/by-sa/3.0",
    "modifications": "Resized and converted to WebP; display may crop to fit.",
    "depicts": "达州市廊桥，2011年城市影像；不是天府新城、罗浮广场或新达一中的实景。",
    "caption": "达州城市影像 · 廊桥，2011"
  },
  {
    "id": "chongqing",
    "file": "journey-chongqing.webp",
    "mobile_file": "journey-chongqing-small.webp",
    "title": "重庆工商大学 南岸校区正门.jpg",
    "author": "不可思议的诚",
    "source_url": "https://commons.wikimedia.org/wiki/File:%E9%87%8D%E5%BA%86%E5%B7%A5%E5%95%86%E5%A4%A7%E5%AD%A6_%E5%8D%97%E5%B2%B8%E6%A0%A1%E5%8C%BA%E6%AD%A3%E9%97%A8.jpg",
    "license": "CC BY-SA 4.0",
    "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
    "modifications": "Resized and converted to WebP; display may crop to fit.",
    "depicts": "重庆工商大学南岸校区正门，2017年8月。",
    "caption": "重庆工商大学 · 南岸校区正门"
  },
  {
    "id": "southampton",
    "file": "journey-southampton.webp",
    "mobile_file": "journey-southampton-small.webp",
    "title": "Highfield Campus at the University of Southampton - geograph.org.uk - 3168891.jpg",
    "author": "Roger Davies",
    "source_url": "https://commons.wikimedia.org/wiki/File:Highfield_Campus_at_the_University_of_Southampton_-_geograph.org.uk_-_3168891.jpg",
    "license": "CC BY-SA 2.0",
    "license_url": "https://creativecommons.org/licenses/by-sa/2.0",
    "modifications": "Resized and converted to WebP; display may crop to fit.",
    "depicts": "英国南安普顿大学 Highfield 校区公共空间。",
    "caption": "南安普顿大学 · Highfield 校区"
  },
  {
    "id": "school",
    "file": "journey-school-user.webp",
    "title": "达州市第一中学校校门",
    "author": "私人影像",
    "source_url": "",
    "license": "Private image; original rights holder retains rights",
    "license_url": "",
    "modifications": "Cropped to landscape format, resized, and converted to WebP for on-site display.",
    "depicts": "达州市第一中学校门的红色题字标志，1906年字样可见。",
    "caption": "达州一中 · 校门",
    "mobile_file": "journey-school-user.webp"
  },
  {
    "id": "qide",
    "file": "journey-qide-user.webp",
    "title": "深圳夜间商业楼宇街景",
    "author": "私人影像",
    "source_url": "",
    "license": "Private image; original rights holder retains rights",
    "license_url": "",
    "modifications": "Cropped to landscape format, resized, and converted to WebP for on-site display.",
    "depicts": "深圳夜景及商业楼宇外立面；并不宣称这是启德办公室或天利名城内部。",
    "caption": "深圳夜景 · 夜景",
    "mobile_file": "journey-qide-user.webp"
  }
]
;
