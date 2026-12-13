const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { querenMuluCunzai } = require('./bendiShuju.js');

/**
 * 签名工具：为溯源事件与单证存证提供数字签名能力
 * - 首次运行时在 backend/keys 下自动生成 Ed25519 密钥对
 * - 签名内容统一做「键名排序 + 紧凑 JSON」处理，保证同样的数据每次摘要一致
 */
const MIYAO_MULU = path.join(__dirname, '..', 'keys');
const SIYAO_LUJING = path.join(MIYAO_MULU, 'siyao.pem');
const GONGYAO_LUJING = path.join(MIYAO_MULU, 'gongyao.pem');
const SUANFA = 'Ed25519-SHA256';

querenMuluCunzai(MIYAO_MULU);

/**
 * 密钥对不存在时自动生成（首次启动会自动出现 keys 文件夹）
 */
function querenMiyao() {
    if (!fs.existsSync(SIYAO_LUJING) || !fs.existsSync(GONGYAO_LUJING)) {
        const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519', {
            publicKeyEncoding: { type: 'spki', format: 'pem' },
            privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
        });
        fs.writeFileSync(SIYAO_LUJING, privateKey, 'utf8');
        fs.writeFileSync(GONGYAO_LUJING, publicKey, 'utf8');
        console.log('+++++++++++', '已生成节点签名密钥对（Ed25519）:', MIYAO_MULU);
    }
    return {
        siyao: fs.readFileSync(SIYAO_LUJING, 'utf8'),
        gongyao: fs.readFileSync(GONGYAO_LUJING, 'utf8')
    };
}

/**
 * 把对象递归按 key 排序，输出紧凑 JSON，作为签名原文
 */
function guifanHua(shuju) {
    if (shuju === null || typeof shuju !== 'object') {
        return JSON.stringify(shuju === undefined ? null : shuju);
    }
    if (Array.isArray(shuju)) {
        return `[${shuju.map((xiang) => guifanHua(xiang)).join(',')}]`;
    }
    const jian = Object.keys(shuju).sort();
    const neirong = jian.map((k) => `${JSON.stringify(k)}:${guifanHua(shuju[k])}`).join(',');
    return `{${neirong}}`;
}

/**
 * 计算数据摘要（SHA-256）
 */
function jisuanZhaiyao(shuju) {
    return crypto.createHash('sha256').update(guifanHua(shuju)).digest('hex');
}

/**
 * 对数据签名，返回可直接落库、可上链的签名字段
 */
function qianming(shuju, qianmingRen) {
    const { siyao, gongyao } = querenMiyao();
    const zhaiyao = jisuanZhaiyao(shuju);
    // Ed25519 属于「无摘要」签名算法，算法参数传 null
    const qianmingZhi = crypto.sign(null, Buffer.from(zhaiyao, 'utf8'), siyao).toString('base64');
    return {
        suanfa: SUANFA,
        zhaiyao,
        qianmingZhi,
        gongyao,
        qianmingRen: qianmingRen || 'backend',
        qianmingShijian: new Date().toISOString()
    };
}

/**
 * 校验签名：数据是否被改动、签名是否由本节点私钥生成
 */
function yanzhengQianming(shuju, qianmingXinxi) {
    if (!qianmingXinxi || !qianmingXinxi.qianmingZhi || !qianmingXinxi.gongyao) {
        return { valid: false, yuanyin: '缺少签名字段' };
    }
    const zhaiyao = jisuanZhaiyao(shuju);
    if (qianmingXinxi.zhaiyao && qianmingXinxi.zhaiyao !== zhaiyao) {
        return { valid: false, yuanyin: '数据摘要不一致，内容可能已被篡改' };
    }
    try {
        const jieguo = crypto.verify(
            null,
            Buffer.from(zhaiyao, 'utf8'),
            qianmingXinxi.gongyao,
            Buffer.from(qianmingXinxi.qianmingZhi, 'base64')
        );
        return {
            valid: jieguo,
            yuanyin: jieguo ? '签名校验通过' : '签名校验失败'
        };
    } catch (err) {
        return { valid: false, yuanyin: `签名校验异常: ${err.message}` };
    }
}

/**
 * 计算文件摘要（SHA-256），即单证指纹 danzhengHash
 */
function jisuanWenjianZhaiyao(wenjianLujing) {
    const neirong = fs.readFileSync(wenjianLujing);
    return crypto.createHash('sha256').update(neirong).digest('hex');
}

/**
 * 为上链数据生成签名：签名对象为「除 qianming 字段外的全部字段」，
 * 返回值直接写回 data.qianming，区块浏览器据此展示「Ed25519 已签名」
 */
function weiShangLianShujuQianming(shuju, qianmingRen) {
    const qianmingXinxi = qianming(shuju, qianmingRen);
    return qianmingXinxi.qianmingZhi;
}

/**
 * 校验上链数据的签名：从数据中去掉 qianming 后重算摘要并验签
 */
function yanzhengShangLianShuju(shuju) {
    if (!shuju || typeof shuju !== 'object' || !shuju.qianming) {
        return { valid: false, yuanyin: '该区块数据不含签名' };
    }
    const { qianming: qianmingZhi, ...qiyu } = shuju;
    const { gongyao } = querenMiyao();
    try {
        const zhaiyao = jisuanZhaiyao(qiyu);
        const jieguo = crypto.verify(
            null,
            Buffer.from(zhaiyao, 'utf8'),
            gongyao,
            Buffer.from(qianmingZhi, 'base64')
        );
        return { valid: jieguo, yuanyin: jieguo ? '签名校验通过' : '签名校验失败，数据可能被篡改' };
    } catch (err) {
        return { valid: false, yuanyin: `签名校验异常: ${err.message}` };
    }
}

module.exports = {
    MIYAO_MULU,
    SUANFA,
    querenMiyao,
    guifanHua,
    jisuanZhaiyao,
    qianming,
    yanzhengQianming,
    weiShangLianShujuQianming,
    yanzhengShangLianShuju,
    jisuanWenjianZhaiyao
};
