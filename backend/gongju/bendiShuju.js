const fs = require('fs');
const path = require('path');

/**
 * 后端本地数据目录：商品台账、单证记录等落地在这里
 */
const SHUJU_MULU = path.join(__dirname, '..', 'data');
const CHUANJIAN_MULU = path.join(__dirname, '..', 'uploads');

/**
 * 目录不存在时自动递归创建
 */
function querenMuluCunzai(muluLujing) {
    if (!fs.existsSync(muluLujing)) {
        fs.mkdirSync(muluLujing, { recursive: true });
    }
}

// 模块加载时先保证目录存在
querenMuluCunzai(SHUJU_MULU);
querenMuluCunzai(CHUANJIAN_MULU);

/**
 * 读取一个 JSON 数据文件，不存在或解析失败时返回默认值
 */
function duquShuju(wenjianMing, morenZhi) {
    const lujing = path.join(SHUJU_MULU, wenjianMing);
    if (!fs.existsSync(lujing)) {
        return JSON.parse(JSON.stringify(morenZhi));
    }
    try {
        const neirong = fs.readFileSync(lujing, 'utf8');
        if (!neirong.trim()) {
            return JSON.parse(JSON.stringify(morenZhi));
        }
        return JSON.parse(neirong);
    } catch (err) {
        console.log('=-=-=-=-=-=', `读取数据文件 ${wenjianMing} 失败:`, err.message);
        return JSON.parse(JSON.stringify(morenZhi));
    }
}

/**
 * 写入一个 JSON 数据文件（自动建目录）
 */
function baocunShuju(wenjianMing, shuju) {
    querenMuluCunzai(SHUJU_MULU);
    const lujing = path.join(SHUJU_MULU, wenjianMing);
    fs.writeFileSync(lujing, JSON.stringify(shuju, null, 2), 'utf8');
    return shuju;
}

/**
 * 生成一个简单可读的业务主键：前缀 + 时间戳 + 随机位
 */
function shengchengBianhao(qianzhui) {
    const shijian = new Date();
    const nian = shijian.getFullYear();
    const yue = String(shijian.getMonth() + 1).padStart(2, '0');
    const ri = String(shijian.getDate()).padStart(2, '0');
    const suiji = Math.random().toString(36).slice(2, 8).toUpperCase();
    return `${qianzhui}-${nian}${yue}${ri}-${suiji}`;
}

module.exports = {
    SHUJU_MULU,
    CHUANJIAN_MULU,
    querenMuluCunzai,
    duquShuju,
    baocunShuju,
    shengchengBianhao
};
