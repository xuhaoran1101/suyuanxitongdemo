const express = require('express');
const cors = require('cors');
const path = require('path');
const multer = require('multer');

const suyuanLuyou = require('./luyou/suyuanLuyou.js');
const shangpinLuyou = require('./luyou/shangpinLuyou.js');
const danzhengLuyou = require('./luyou/danzhengLuyou.js');
const jiedianLuyou = require('./luyou/jiedianLuyou.js');
const { jiedianPeizhi } = require('./peizhi/juesePeizhi.js');
const { querenMiyao } = require('./gongju/qianmingGongju.js');

const FUWU_DUANKOU = Number(process.env.BACKEND_PORT || 4000);

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

// 单证原件静态访问（前端可直接预览）
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// 健康检查（前端侧边栏按 zhuangtai === 'ok' 判断后端是否在线）
app.get('/api/jiankang', (req, res) => {
    res.send({
        ok: true,
        zhuangtai: 'ok',
        fuwu: '自贸港跨境电商溯源存证后端',
        duankou: FUWU_DUANKOU,
        shijian: new Date().toLocaleString('zh-CN', { hour12: false })
    });
});

app.use('/api/suyuan', suyuanLuyou);
app.use('/api/shangpin', shangpinLuyou);
app.use('/api/danzheng', danzhengLuyou);
app.use('/api/jiedian', jiedianLuyou);

// 404
app.use((req, res) => {
    res.status(404).send({ error: `接口不存在: ${req.method} ${req.originalUrl}` });
});

// 统一错误处理（含文件上传体积超限）
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        res.status(400).send({ error: err.code === 'LIMIT_FILE_SIZE' ? '单证文件超过 20MB 限制' : `上传失败: ${err.message}` });
        return;
    }
    console.log('=-=-=-=-=-=', '后端异常:', err.message);
    res.status(500).send({ error: err.message || '服务器内部错误' });
});

// 首次启动自动生成签名密钥对（backend/keys）
querenMiyao();

app.listen(FUWU_DUANKOU, () => {
    console.log('+-+-+-+-+-+-+-+-+ 自贸港跨境电商溯源存证系统 · 后端服务已启动');
    console.log(`+-+-+-+-+-+-+-+-+ 本地地址: http://127.0.0.1:${FUWU_DUANKOU}`);
    console.log('+-+-+-+-+-+-+-+-+ 对接区块链节点:');
    jiedianPeizhi.forEach((jiedian) => {
        console.log(`    [${jiedian.bianhao}] ${jiedian.juese}（${jiedian.mingcheng}） -> ${jiedian.api}  (P2P ${jiedian.p2pDuankou})`);
    });
});
