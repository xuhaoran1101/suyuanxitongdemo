<script setup>
import { syDuanHaxi } from '../../gongju/syGeshihua.js';

// 全链跨境时间轴：按区块高度顺序展示每一笔流转事件
defineProps({
    shijianzhou: {
        type: Array,
        default: () => [],
    },
});
</script>

<template>
    <el-timeline v-if="shijianzhou.length" class="sy-shijianzhou">
        <el-timeline-item
            v-for="shijian in shijianzhou"
            :key="shijian.hash"
            :timestamp="shijian.shijian"
            placement="top"
            type="primary"
            size="large"
        >
            <div class="sy-shijian-toubu">
                <span class="sy-shijian-biaoti">区块 #{{ shijian.index }} · {{ shijian.huanjieMingcheng }}</span>
                <el-tag size="small" effect="plain">{{ shijian.jueseMingcheng }}</el-tag>
                <el-tag size="small" type="info" effect="plain">{{ shijian.didian || '未填写地点' }}</el-tag>
            </div>

            <div class="sy-shijian-shuju">
                <div><b>区块哈希：</b><span class="sy-dengkuan" :title="shijian.hash">{{ syDuanHaxi(shijian.hash, 16, 12) }}</span></div>
                <div><b>前序哈希：</b><span class="sy-dengkuan" :title="shijian.previousHash">{{ syDuanHaxi(shijian.previousHash, 16, 12) }}</span></div>
                <div>
                    <b>随机数 nonce：</b><span class="sy-shuzidenkuan">{{ shijian.nonce }}</span>
                    <span class="sy-fenge">·</span>
                    <b>时间戳：</b><span class="sy-shuzidenkuan">{{ shijian.timestamp }}</span>
                </div>
                <div v-if="shijian.qianming">
                    <b>Ed25519 签名：</b>
                    <span class="sy-dengkuan" :title="shijian.qianming">{{ syDuanHaxi(shijian.qianming, 16, 12) }}</span>
                </div>
                <div v-if="shijian.danzhengBianhao"><b>关联单证：</b>{{ shijian.danzhengBianhao }}</div>
                <div v-if="shijian.beizhu"><b>备注：</b>{{ shijian.beizhu }}</div>
            </div>
        </el-timeline-item>
    </el-timeline>
    <div v-else class="sy-kongzhuangtai">该溯源码暂无链上记录</div>
</template>

<style scoped>
.sy-shijian-toubu {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
}

.sy-shijian-biaoti {
    font-size: 15px;
    font-weight: 650;
    letter-spacing: -0.01em;
}

.sy-shijian-shuju {
    margin-top: 8px;
    padding: 10px 12px;
    border-radius: 10px;
    background: rgba(242, 244, 248, 0.7);
    border: 1px dashed rgba(60, 60, 67, 0.14);
    font-size: 13px;
    line-height: 1.75;
    color: var(--sy-cizi);
}

.sy-shijian-shuju b {
    color: var(--sy-zhuzi);
    font-weight: 600;
}

.sy-fenge {
    margin: 0 8px;
    opacity: 0.5;
}

.sy-kongzhuangtai {
    padding: 26px 0;
    text-align: center;
    color: var(--sy-cizi);
}
</style>
