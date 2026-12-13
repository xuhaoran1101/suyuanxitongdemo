const crypto = require('crypto');
const Block = require('./Block.js');
const { syDuquQukuailian, syBaocunQukuailian } = require('./bendiCunchu.js');

/**
 * 区块链类：负责链的维护、挖矿、校验、持久化与替换
 * 与上个项目的区别：哈希算法改为「带分隔符 + JSON 序列化」形式，
 * 并把账本落到本地 JSON 文件，节点重启后可以自动恢复。
 */
class Blockchain {
    constructor(cunchuLujing) {
        this.cunchuLujing = cunchuLujing || null; // 本地账本文件路径
        this.blockchain = [Block.genesis];        // 初始化只包含创世区块
        this.nandu = 3;                           // 挖矿难度：哈希需要以 3 个 0 开头
        this.huifuBendiZhangben();                // 启动时尝试恢复本地账本
    }

    /**
     * 从本地 JSON 文件恢复账本：逐块做链式校验，校验通过才入链
     */
    huifuBendiZhangben() {
        const bendiQukuai = syDuquQukuailian(this.cunchuLujing);
        if (!bendiQukuai) {
            console.log('+++++++++++', '首次初始化本地账本:', this.cunchuLujing || '（未开启持久化）');
            this.baocun();
            return;
        }
        try {
            const linshiLian = [Block.genesis];
            for (let i = 1; i < bendiQukuai.length; i++) {
                const xiang = bendiQukuai[i];
                const qukuai = new Block(
                    xiang.index,
                    xiang.previousHash,
                    xiang.timestamp,
                    xiang.data,
                    xiang.hash,
                    xiang.nonce
                );
                if (!this.jiaoyanXiaYigeQukuai(qukuai, linshiLian[linshiLian.length - 1])) {
                    throw new Error(`区块 #${xiang.index} 未通过链式校验`);
                }
                linshiLian.push(qukuai);
            }
            this.blockchain = linshiLian;
            console.log('+++++++++++', `已从本地账本恢复 ${this.blockchain.length} 个区块:`, this.cunchuLujing);
        } catch (err) {
            this.blockchain = [Block.genesis];
            console.log('=-=-=-=-=-=', '恢复本地账本失败，已回退到创世区块:', err.message);
            this.baocun();
        }
    }

    /**
     * 把当前账本写入本地 JSON 文件
     */
    baocun() {
        syBaocunQukuailian(this.cunchuLujing, this.blockchain);
    }

    /**
     * 计算区块哈希：index|previousHash|timestamp|JSON(data)|nonce
     * data 统一先做 JSON 序列化再参与计算，保证字符串与对象两种形态在多节点上计算结果完全一致
     */
    static jisuanHash(index, previousHash, timestamp, data, nonce) {
        const shujuZifuchuan = JSON.stringify(data);
        return crypto
            .createHash('sha256')
            .update(`${index}|${previousHash}|${timestamp}|${shujuZifuchuan}|${nonce}`)
            .digest('hex');
    }

    // 获取整条链
    get() {
        return this.blockchain;
    }

    // 获取最新区块
    get latestBlock() {
        return this.blockchain[this.blockchain.length - 1];
    }

    // 判断哈希是否满足难度要求
    jiaoyanNandu(hash) {
        return String(hash).startsWith('0'.repeat(this.nandu));
    }

    /**
     * 工作量证明：不断调整 nonce，直到哈希满足难度要求
     */
    chanshengXiaYigeQukuai(data) {
        const xiaYigeSuoyin = this.latestBlock.index + 1;
        const qianYigeHash = this.latestBlock.hash;
        const shijianChuo = new Date().getTime();
        let nonce = 0;
        let hash = Blockchain.jisuanHash(xiaYigeSuoyin, qianYigeHash, shijianChuo, data, nonce);
        while (!this.jiaoyanNandu(hash)) {
            nonce++;
            hash = Blockchain.jisuanHash(xiaYigeSuoyin, qianYigeHash, shijianChuo, data, nonce);
        }
        return new Block(xiaYigeSuoyin, qianYigeHash, shijianChuo, data, hash, nonce);
    }

    /**
     * 挖矿：生成新区块并上链，返回新区块（供接口回显）
     */
    mine(data) {
        const xinQukuai = this.chanshengXiaYigeQukuai(data);
        this.tianjiaQukuai(xinQukuai);
        return xinQukuai;
    }

    /**
     * 添加区块：先做链式校验，通过后入链并立即持久化
     */
    tianjiaQukuai(xinQukuai) {
        if (!this.jiaoyanXiaYigeQukuai(xinQukuai, this.latestBlock)) {
            throw new Error(`区块 #${xinQukuai.index} 校验失败，拒绝上链`);
        }
        this.blockchain.push(xinQukuai);
        this.baocun();
        console.log('**-*-*-*-*-*-*-*-*-*', `新区块 #${xinQukuai.index} 已上链, hash: ${xinQukuai.hash}`);
    }

    /**
     * 校验「候选区块」是否为「前一个区块」的合法后继
     */
    jiaoyanXiaYigeQukuai(xinQukuai, qianYigeQukuai) {
        if (Number(qianYigeQukuai.index) + 1 !== Number(xinQukuai.index)) {
            return false;
        }
        if (qianYigeQukuai.hash !== xinQukuai.previousHash) {
            return false;
        }
        const chongxinJisuan = Blockchain.jisuanHash(
            xinQukuai.index,
            xinQukuai.previousHash,
            xinQukuai.timestamp,
            xinQukuai.data,
            xinQukuai.nonce
        );
        if (chongxinJisuan !== xinQukuai.hash) {
            return false;
        }
        return this.jiaoyanNandu(xinQukuai.hash);
    }

    /**
     * 校验整条链：创世区块固定可信，从索引 1 开始逐块校验
     */
    jiaoyanZhengTiaoLian(qukuaiLian) {
        if (!Array.isArray(qukuaiLian) || qukuaiLian.length === 0) {
            return false;
        }
        if (JSON.stringify(qukuaiLian[0]) !== JSON.stringify(Block.genesis)) {
            return false;
        }
        for (let i = 1; i < qukuaiLian.length; i++) {
            if (!this.jiaoyanXiaYigeQukuai(qukuaiLian[i], qukuaiLian[i - 1])) {
                return false;
            }
        }
        return true;
    }

    /**
     * 对外输出校验详情：给 /validate 接口与命令行巡检使用
     */
    jiaoyanQukuailianXiangqing() {
        const xiangqing = [];
        let quanbuYouxiao = true;

        const chuangshiXihe = Blockchain.jisuanHash(
            Block.genesis.index,
            Block.genesis.previousHash,
            Block.genesis.timestamp,
            Block.genesis.data,
            Block.genesis.nonce
        );
        const chuangshiYouxiao = chuangshiXihe === Block.genesis.hash;
        if (!chuangshiYouxiao) {
            quanbuYouxiao = false;
        }
        xiangqing.push({
            index: Block.genesis.index,
            hash: Block.genesis.hash,
            valid: chuangshiYouxiao,
            yuanyin: chuangshiYouxiao ? '创世区块哈希匹配' : '创世区块哈希被篡改'
        });

        for (let i = 1; i < this.blockchain.length; i++) {
            const dangqian = this.blockchain[i];
            const shangyige = this.blockchain[i - 1];
            let youxiao = this.jiaoyanXiaYigeQukuai(dangqian, shangyige);
            let yuanyin = youxiao ? '链式校验通过' : '哈希或前序指向不一致';
            if (Number(dangqian.index) !== Number(shangyige.index) + 1) {
                youxiao = false;
                yuanyin = '区块高度不连续';
            }
            if (!youxiao) {
                quanbuYouxiao = false;
            }
            xiangqing.push({
                index: dangqian.index,
                hash: dangqian.hash,
                valid: youxiao,
                yuanyin
            });
        }

        return {
            valid: quanbuYouxiao,
            blockCount: this.blockchain.length,
            latestIndex: this.latestBlock.index,
            latestHash: this.latestBlock.hash,
            nandu: this.nandu,
            cunchuLujing: this.cunchuLujing,
            xiangqing
        };
    }

    /**
     * 用网络中最长且合法的链替换本地链
     */
    tihuanLian(xinLian) {
        const guifanLian = xinLian.map((xiang) => new Block(
            xiang.index,
            xiang.previousHash,
            xiang.timestamp,
            xiang.data,
            xiang.hash,
            xiang.nonce
        ));
        if (guifanLian.length > this.blockchain.length && this.jiaoyanZhengTiaoLian(guifanLian)) {
            this.blockchain = guifanLian;
            this.baocun();
            console.log('+++++++++++', `本地区块链已被最长链替换，当前块高: ${this.latestBlock.index}`);
            return true;
        }
        console.log('=-=-=-=-=-=', '收到的区块链不满足替换条件，保留本地区块链');
        return false;
    }
}

module.exports = Blockchain;
