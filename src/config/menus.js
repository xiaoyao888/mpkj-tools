import {
  BookOutlined,
  CalculatorOutlined,
  CodeOutlined,
  DollarOutlined,
  EditOutlined,
  FileImageOutlined,
  FilePdfOutlined,
  FileWordOutlined,
  FontSizeOutlined,
  GroupOutlined,
  KeyOutlined,
  PlusCircleOutlined,
  BlockOutlined,
  FileTextOutlined,
  HighlightOutlined,
  SmileOutlined,
  TagsOutlined,
  FieldTimeOutlined,
  NumberOutlined,
  QrcodeOutlined,
  AudioOutlined,
  FormOutlined,
  ScissorOutlined,
  PictureOutlined,
  MobileOutlined,
  EnvironmentOutlined,
  VideoCameraOutlined,
  SoundOutlined
} from '@ant-design/icons-vue';

/**
 * 全站菜单分类配置：顶部菜单与首页共用
 * key 为分类标识，title 为分类名称，icon 为分类图标
 * children 中的 path 需与路由 path 保持一致
 */
export const MENU_GROUPS = [
  {
    key: 'finance',
    title: '财税计算',
    icon: CalculatorOutlined,
    children: [
      { path: '/rateCalc', name: '小微企业税负计算器', desc: '小微企业税负率快速计算' },
      { path: '/rmbConverter', name: '人民币大写转换器', desc: '数字转人民币大写金额' }
    ]
  },
  {
    key: 'text',
    title: '文本处理',
    icon: FontSizeOutlined,
    children: [
      { path: '/wxEditor', name: '公众号文章编辑器', desc: '微信公众号图文排版与素材编辑' },
      { path: '/daxiaoxie', name: '字母大小写转化', desc: '英文大小写与命名格式转换' },
      { path: '/chineseToPinyin', name: '汉字批量转拼音', desc: '汉字批量转换为拼音' },
      { path: '/symbols', name: '特殊符号大全', desc: '数学图形箭头等符号点击复制' },
      { path: '/wordCount', name: '字数统计工具', desc: '统计汉字、字母、数字与符号数量' },
      { path: '/qrcode', name: '二维码生成器', desc: '在线生成各种格式的二维码图片' }
    ]
  },
  {
    key: 'image-file',
    title: '图片与文件',
    icon: FileImageOutlined,
    children: [
      { path: '/imageToPdf', name: '图片合并PDF', desc: '多张图片合并为 PDF' },
      { path: '/wordToPdf', name: 'Word导出PDF', desc: 'Word 文档导出为 PDF' },
      { path: '/watermark', name: '图片加水印', desc: '批量添加文字水印' },
      { path: '/imageCrop', name: '图片裁剪压缩', desc: '在线裁剪图片并压缩体积' },
      { path: '/imageToIco', name: '图片转ICO', desc: 'PNG/JPG 转多尺寸 ICO 图标' },
      { path: '/iphoneFrame', name: 'iPhone截图套壳', desc: '各型号 iPhone 截图套壳导出 PNG' },
      { path: '/fileToBase64', name: '文件转Base64', desc: '文件转 Base64 编码' }
    ]
  },
  {
    key: 'av-convert',
    title: '音视频转换',
    icon: VideoCameraOutlined,
    children: [
      { path: '/videoToMp3', name: '视频提取音频', desc: '从视频中单独提取音频并转为 MP3' },
      { path: '/audioMerge', name: '音频合并', desc: '将多个 MP3 按顺序拼接为一个 MP3' },
      { path: '/m4aToMp3', name: 'M4A批量转MP3', desc: '批量将 M4A 音频转换为 MP3' }
    ]
  },
  {
    key: 'security',
    title: '安全加密',
    icon: KeyOutlined,
    children: [{ path: '/pwdGen', name: '密码生成器', desc: '随机生成高强度密码' }]
  },
  {
    key: 'devtools',
    title: '开发工具',
    icon: CodeOutlined,
    children: [
      { path: '/jsonFormat', name: 'JSON格式化校验', desc: 'JSON 格式化、压缩、转义与校验' },
      { path: '/cronGen', name: 'Cron表达式生成器', desc: 'Quartz Cron 表达式可视化生成与解析' }
    ]
  },
  {
    key: 'map',
    title: '地图工具',
    icon: EnvironmentOutlined,
    children: [
      { path: '/mapPicker', name: '腾讯地图选点', desc: '地图上绘制点线面并复制经纬度坐标' }
    ]
  },
  {
    key: 'education',
    title: '学习教育',
    icon: BookOutlined,
    children: [
      { path: '/mathGen', name: '一年级数学练习', desc: '一年级数学口算题生成' },
      { path: '/chineseGen', name: '一年级语文练习', desc: '一年级语文练习生成' }
    ]
  },
  {
    key: 'entertainment',
    title: '休闲娱乐',
    icon: SmileOutlined,
    children: [
      { path: '/gobang', name: '五子棋游戏', desc: '人机对战五子棋小游戏' }
    ]
  }
];

// 工具图标映射，供首页卡片使用
export const TOOL_ICONS = {
  '/rateCalc': CalculatorOutlined,
  '/pwdGen': KeyOutlined,
  '/rmbConverter': DollarOutlined,
  '/daxiaoxie': FontSizeOutlined,
  '/chineseToPinyin': EditOutlined,
  '/symbols': TagsOutlined,
  '/wordCount': NumberOutlined,
  '/qrcode': QrcodeOutlined,
  '/jsonFormat': CodeOutlined,
  '/cronGen': FieldTimeOutlined,
  '/gobang': BlockOutlined,
  '/fileToBase64': FileTextOutlined,
  '/mathGen': PlusCircleOutlined,
  '/chineseGen': BookOutlined,
  '/imageToPdf': FilePdfOutlined,
  '/wordToPdf': FileWordOutlined,
  '/watermark': HighlightOutlined,
  '/imageCrop': ScissorOutlined,
  '/imageToIco': PictureOutlined,
  '/iphoneFrame': MobileOutlined,
  '/m4aToMp3': AudioOutlined,
  '/videoToMp3': VideoCameraOutlined,
  '/audioMerge': SoundOutlined,
  '/wxEditor': FormOutlined,
  '/mapPicker': EnvironmentOutlined
};
