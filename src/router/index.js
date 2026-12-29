import { createRouter, createWebHistory } from 'vue-router'

// 注意：所有工具页面统一走下方的路由懒加载（() => import(...)）。
// 切勿在此处静态 import 工具组件，否则会把组件及其重型依赖
// （如 chineseToPinyin 的 pinyin 词典）全部打进主包 index.js。
import Home from "@/views/Home.vue";
import BlankLayout from "@/components/layouts/BlankLayout.vue";
import PageLayout from "@/components/layouts/PageLayout.vue";

const routes = [
    {
        path: '/',
        name: '首页',
        component: PageLayout,
        children: [{
            path: '',
            name: '工具列表',
            meta: { title: '工具列表' },
            component: Home
        }]
    },
    {
        path: '/rateCalc',
        name: '小微企业税负计算器',
        component: PageLayout,
        children:[{
            path: '/rateCalc',
            meta:{title:'小微企业税负计算器'},
            component: () => import(/* webpackChunkName: "user" */ '@/views/tools/rateCalc.vue')
        }]
    },
    {
        path: '/pwdGen',
        name: '密码生成器',
        component: PageLayout,
        children:[{
            path: '/pwdGen',
            meta:{title:'密码生成器'},
            component: () => import(/* webpackChunkName: "user" */ '@/views/tools/pwdGen.vue')
        }]
    },
    {
        path: '/rmbConverter',
        name: '人民币大写转换器',
        component: PageLayout,
        children:[{
            path: '/rmbConverter',
            meta:{title:'人民币大写转换器'},
            component: () => import(/* webpackChunkName: "user" */ '@/views/tools/RMBConverter.vue')
        }]
    },
    {
        path: '/daxiaoxie',
        name: '字母大小写转化',
        component: PageLayout,
        children:[{
            path: '/daxiaoxie',
            meta:{title:'人民币大写字母大小写转化转换器'},
            component: () => import(/* webpackChunkName: "user" */ '@/views/tools/daxiaoxie.vue')
        }]
    },
    {
        path: '/chineseToPinyin',
        name: '汉字批量转拼音',
        component: PageLayout,
        children:[{
            path: '/chineseToPinyin',
            meta:{title:'汉字批量转拼音'},
            component: () => import(/* webpackChunkName: "user" */ '@/views/tools/chineseToPinyin.vue')
        }]
    },
    {
        path: '/gobang',
        name: '五子棋游戏',
        component: BlankLayout,
        children: [{
            path: '/gobang',
            meta:{title:'五子棋游戏'},
            component: () => import(/* webpackChunkName: "user" */ '@/views/games/gobang.vue')
        }]
    },
    // 在路由数组中添加
    {
      path: '/fileToBase64',
      name: '文件转Base64',
      component: PageLayout,
      children:[{
        path: '/fileToBase64',
        meta:{title:'文件转Base64'},
        component: () => import('@/views/tools/fileToBase64.vue')
      }]
    },
    {
        path: '/mathGen',
        name: '一年级数学练习',
        component: PageLayout,
        children:[{
            path: '/mathGen',
            meta:{title:'一年级数学练习'},
            component: () => import(/* webpackChunkName: "user" */ '@/views/tools/mathGen.vue')
        }]
    },
    {
        path: '/chineseGen',
        name: '一年级语文练习',
        component: PageLayout,
        children:[{
            path: '/chineseGen',
            meta:{title:'一年级语文练习'},
            component: () => import(/* webpackChunkName: "user" */ '@/views/tools/chineseGen.vue')
        }]
    },
    {
      path: '/imageToPdf',
      name: '图片合并PDF',
      component: PageLayout,
      children:[{
        path: '/imageToPdf',
        meta:{title:'图片合并PDF'},
        component: () => import('@/views/tools/imageToPdf.vue')
      }]
    },
    {
      path: '/wordToPdf',
      name: 'Word导出PDF',
      component: PageLayout,
      children:[{
        path: '/wordToPdf',
        meta:{title:'Word导出PDF'},
        component: () => import('@/views/tools/wordToPdf.vue')
      }]
    },
    {
      path: '/watermark',
      name: '图片加水印',
      component: PageLayout,
      children:[{
        path: '/watermark',
        meta:{title:'图片加水印'},
        component: () => import('@/views/tools/watermark.vue')
      }]
    },
    {
      path: '/imageCrop',
      name: '图片裁剪压缩',
      component: PageLayout,
      children:[{
        path: '/imageCrop',
        meta:{title:'图片裁剪压缩'},
        component: () => import('@/views/tools/imageCrop.vue')
      }]
    },
    {
      path: '/imageToIco',
      name: '图片转ICO',
      component: PageLayout,
      children:[{
        path: '/imageToIco',
        meta:{title:'图片转ICO'},
        component: () => import('@/views/tools/imageToIco.vue')
      }]
    },
    {
      path: '/iphoneFrame',
      name: 'iPhone截图套壳',
      component: PageLayout,
      children:[{
        path: '/iphoneFrame',
        meta:{title:'iPhone截图套壳'},
        component: () => import('@/views/tools/iphoneFrame.vue')
      }]
    },
    {
      path: '/mapPicker',
      name: '腾讯地图选点',
      component: PageLayout,
      children:[{
        path: '/mapPicker',
        meta:{title:'腾讯地图选点'},
        component: () => import('@/views/tools/mapPicker.vue')
      }]
    },
    {
      path: '/symbols',
      name: '特殊符号大全',
      component: PageLayout,
      children:[{
        path: '/symbols',
        meta:{title:'特殊符号大全'},
        component: () => import('@/views/tools/symbols.vue')
      }]
    },
    {
      path: '/jsonFormat',
      name: 'JSON格式化校验',
      component: PageLayout,
      children:[{
        path: '/jsonFormat',
        meta:{title:'JSON格式化校验'},
        component: () => import('@/views/tools/jsonFormat.vue')
      }]
    },
    {
      path: '/cronGen',
      name: 'Cron表达式生成器',
      component: PageLayout,
      children:[{
        path: '/cronGen',
        meta:{title:'Cron表达式生成器'},
        component: () => import('@/views/tools/cronGen.vue')
      }]
    },
    {
      path: '/wordCount',
      name: '字数统计工具',
      component: PageLayout,
      children:[{
        path: '/wordCount',
        meta:{title:'字数统计工具'},
        component: () => import('@/views/tools/wordCount.vue')
      }]
    },
    {
      path: '/qrcode',
      name: '二维码生成器',
      component: PageLayout,
      children:[{
        path: '/qrcode',
        meta:{title:'二维码生成器'},
        component: () => import('@/views/tools/qrcode.vue')
      }]
    },
    {
      path: '/m4aToMp3',
      name: 'M4A批量转MP3',
      component: PageLayout,
      children:[{
        path: '/m4aToMp3',
        meta:{title:'M4A批量转MP3'},
        component: () => import('@/views/tools/m4aToMp3.vue')
      }]
    },
    {
      path: '/videoToMp3',
      name: '视频提取音频',
      component: PageLayout,
      children:[{
        path: '/videoToMp3',
        meta:{title:'视频提取音频'},
        component: () => import('@/views/tools/videoToMp3.vue')
      }]
    },
    {
      path: '/audioMerge',
      name: '音频合并',
      component: PageLayout,
      children:[{
        path: '/audioMerge',
        meta:{title:'音频合并'},
        component: () => import('@/views/tools/audioMerge.vue')
      }]
    },
    {
      path: '/wxEditor',
      name: '公众号文章编辑器',
      component: BlankLayout,
      children:[{
        path: '/wxEditor',
        meta:{title:'公众号文章编辑器'},
        component: () => import('@/views/tools/wxEditor.vue')
      }]
    }
]

const router = createRouter({
    history: createWebHistory(),
    routes
})

export default router
