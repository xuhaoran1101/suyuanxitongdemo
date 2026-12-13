const net = require('net');
const messageType = require('./messages-type.js');
const Messages = require('./messages.js');
const {
    REQUEST_LATEST_BLOCK,
    RECEIVE_LATEST_BLOCK,
    REQUEST_LATEST_BLOCKCHAIN,
    RECEIVE_LATEST_BLOCKCHAIN,
    HANDSHAKE
} = messageType;

/**
 * P2P 网络类：负责节点之间的 TCP 长连接、区块广播、握手与同步
 */
class PeerToPeer {
    constructor(blockchain) {
        this.peers = [];                 // 已连接的邻居节点（socket 列表）
        this.blockchain = blockchain;     // 引用区块链实例
        this.serverPort = null;           // 本节点 P2P 监听端口
        this.server = null;
    }

    /**
     * 启动 P2P 服务端，监听指定端口
     */
    startServer(port) {
        this.serverPort = port;
        this.server = net.createServer((socket) => {
            this.initConnection(socket);
        }).listen(port);
        this.server.on('error', (err) => {
            console.log('=-=-=-=-=-=', 'P2P 服务启动失败:', err.message);
        });
        console.log('+++++++++++', `P2P 服务已启动，监听端口: ${port}`);
    }

    /**
     * 主动连接到邻居节点
     */
    connectToPeer(host, port) {
        const duankou = Number(port);
        if (!host || !Number.isInteger(duankou) || duankou <= 0) {
            throw new Error('邻居节点地址不合法');
        }
        const yilianJiedian = this.peers.find((peer) => peer.peerInfo
            && String(peer.peerInfo.host) === String(host)
            && Number(peer.peerInfo.port) === duankou);
        if (yilianJiedian) {
            return yilianJiedian;
        }
        const socket = net.connect(duankou, host, () => {
            console.log('+++++++++++', `已连接到邻居节点 ${host}:${duankou}`);
            socket.targetHost = host;
            socket.targetPort = duankou;
            this.initConnection(socket);
        });
        socket.on('error', (err) => {
            console.log('=-=-=-=-=-=', `连接邻居节点 ${host}:${duankou} 失败:`, err.message);
        });
        return socket;
    }

    /**
     * 初始化一条新连接：登记邻居、绑定消息与错误处理器、握手并索要最新区块
     */
    initConnection(connection) {
        const yilian = this.peers.find((peer) => peer === connection);
        if (yilian) {
            return;
        }
        connection.peerInfo = {
            host: connection.targetHost || connection.remoteAddress,
            port: connection.targetPort || connection.remotePort,
            connectedAt: new Date()
        };
        this.peers.push(connection);
        this.initMessageHandler(connection);
        this.initErrorHandler(connection);

        if (this.serverPort) {
            this.write(connection, Messages.sendHandshake(this.serverPort));
        }
        this.write(connection, Messages.getLatestBlock());
    }

    /**
     * 处理 TCP 粘包：把缓冲区里连续的 JSON 消息逐个切出来
     */
    initMessageHandler(connection) {
        let huancun = '';
        connection.on('data', (data) => {
            huancun += data.toString('utf8');
            let bianjie = huancun.indexOf('}{');
            while (bianjie !== -1) {
                const xiaoxiZifuchuan = huancun.substring(0, bianjie + 1);
                huancun = huancun.substring(bianjie + 1);
                this.chuliXiaoxiZifuchuan(connection, xiaoxiZifuchuan);
                bianjie = huancun.indexOf('}{');
            }
            if (huancun.length > 0) {
                try {
                    const xiaoxi = JSON.parse(huancun);
                    this.handleMessage(connection, xiaoxi);
                    huancun = '';
                } catch (err) {
                    // 消息还不完整，等待后续数据包
                }
            }
        });
    }

    chuliXiaoxiZifuchuan(connection, xiaoxiZifuchuan) {
        try {
            const xiaoxi = JSON.parse(xiaoxiZifuchuan);
            this.handleMessage(connection, xiaoxi);
        } catch (err) {
            console.log('=-=-=-=-=-=', '消息解析失败:', err.message);
        }
    }

    /**
     * 连接异常与关闭时，把邻居从列表中摘除
     */
    initErrorHandler(connection) {
        connection.on('error', (err) => {
            console.log('=-=-=-=-=-=', '邻居连接异常:', err.message);
            this.peers = this.peers.filter((peer) => peer !== connection);
        });
        connection.on('close', () => {
            const host = connection.peerInfo?.host || connection.remoteAddress;
            const port = connection.peerInfo?.port || connection.remotePort;
            this.peers = this.peers.filter((peer) => peer !== connection);
            if (port) {
                console.log('=-=-=-=-=-=', `邻居连接已断开: ${host}:${port}`);
            }
        });
    }

    /**
     * 广播最新区块给所有邻居
     */
    broadcastLatest() {
        if (this.peers.length === 0) {
            return;
        }
        this.broadcast(Messages.sendLatestBlock(this.blockchain.latestBlock));
    }

    broadcast(xiaoxi) {
        this.peers.forEach((peer) => {
            this.write(peer, xiaoxi);
        });
    }

    write(peer, xiaoxi) {
        try {
            peer.write(JSON.stringify(xiaoxi));
        } catch (err) {
            console.log('=-=-=-=-=-=', '消息发送失败:', err.message);
        }
    }

    /**
     * 向所有邻居请求完整区块链，用于手动触发同步恢复
     */
    syncWithPeers() {
        if (this.peers.length === 0) {
            return false;
        }
        this.broadcast(Messages.getBlockchain());
        return true;
    }

    /**
     * 消息分发
     */
    handleMessage(peer, xiaoxi) {
        switch (xiaoxi.type) {
            case HANDSHAKE:
                if (peer.peerInfo && xiaoxi.data && xiaoxi.data.port) {
                    peer.peerInfo.port = xiaoxi.data.port;
                    console.log('+++++++++++', `收到握手信息，更新节点端口为 ${xiaoxi.data.port}`);
                }
                break;
            case REQUEST_LATEST_BLOCK:
                this.write(peer, Messages.sendLatestBlock(this.blockchain.latestBlock));
                break;
            case REQUEST_LATEST_BLOCKCHAIN:
                this.write(peer, Messages.sendBlockchain(this.blockchain.get()));
                break;
            case RECEIVE_LATEST_BLOCK:
                this.chuliShoudaoZuixinQukuai(peer, xiaoxi);
                break;
            case RECEIVE_LATEST_BLOCKCHAIN:
                this.chuliShoudaoZhengTiaoLian(xiaoxi);
                break;
            default:
                console.log('=-=-=-=-=-=', '收到无法识别的消息类型:', xiaoxi.type);
        }
    }

    /**
     * 收到邻居广播的最新区块
     */
    chuliShoudaoZuixinQukuai(peer, xiaoxi) {
        const shoudaoQukuai = xiaoxi.data;
        if (!shoudaoQukuai) {
            return;
        }
        const bendiZuixin = this.blockchain.latestBlock;

        if (bendiZuixin.hash === shoudaoQukuai.hash) {
            return; // 已经同步过，忽略
        }
        if (bendiZuixin.hash === shoudaoQukuai.previousHash) {
            try {
                this.blockchain.tianjiaQukuai(shoudaoQukuai);
                this.broadcastLatest(); // 继续向其他邻居扩散，保证网络收敛
            } catch (err) {
                console.log('=-=-=-=-=-=', '接收区块失败:', err.message);
            }
            return;
        }
        if (Number(shoudaoQukuai.index) > Number(bendiZuixin.index)) {
            // 本地区块落后，直接索要整条链
            this.write(peer, Messages.getBlockchain());
        }
    }

    /**
     * 收到邻居发来的整条链
     */
    chuliShoudaoZhengTiaoLian(xiaoxi) {
        if (!Array.isArray(xiaoxi.data)) {
            return;
        }
        try {
            this.blockchain.tihuanLian(xiaoxi.data);
        } catch (err) {
            console.log('=-=-=-=-=-=', '链替换失败:', err.message);
        }
    }

    /**
     * 关闭所有邻居连接
     */
    closeConnection() {
        this.peers.forEach((peer) => {
            try {
                peer.end();
            } catch (err) {
                console.log('=-=-=-=-=-=', '关闭连接失败:', err.message);
            }
        });
        this.peers = [];
    }
}

module.exports = PeerToPeer;
