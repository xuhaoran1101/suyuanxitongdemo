<script setup>
import { onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { huoquShangpinLiebiao } from '../api/shangpinApi.js';
import { huoquDanzhengLiebiao } from '../api/danzhengApi.js';
import ShangpinDangan from '../components/luru/ShangpinDangan.vue';
import LiuzhuanBiaodan from '../components/luru/LiuzhuanBiaodan.vue';
import DanzhengShangchuan from '../components/luru/DanzhengShangchuan.vue';

// 跨境流转与存证：商品建档 → 流转事件上链 → 单证上传存证
const shangpinLiebiao = ref([]);
const danzhengLiebiao = ref([]);

/**
 * 加载已建档商品与已存证单证，供下拉选择与列表展示
 */
async function jiazai() {
    try {
        const [shangpin, danzheng] = await Promise.all([
            huoquShangpinLiebiao(),
            huoquDanzhengLiebiao(),
        ]);
        shangpinLiebiao.value = shangpin.shuju || [];
        danzhengLiebiao.value = danzheng.shuju || [];
    } catch (err) {
        ElMessage.error(`加载基础数据失败：${err.message}`);
    }
}

onMounted(jiazai);
</script>

<template>
    <div class="sy-yemian">
        <div class="sy-yemiantoubu sy-jianju-xia">
            <h2 class="sy-yemianbiaoti">跨境流转与存证</h2>
        </div>

        <el-row :gutter="14">
            <el-col :xs="24" :lg="12">
                <ShangpinDangan @chenggong="jiazai" />
            </el-col>
            <el-col :xs="24" :lg="12">
                <LiuzhuanBiaodan :shangpin-liebiao="shangpinLiebiao" @chenggong="jiazai" />
            </el-col>
        </el-row>

        <div class="sy-jianju-shang">
            <DanzhengShangchuan
                :shangpin-liebiao="shangpinLiebiao"
                :danzheng-liebiao="danzhengLiebiao"
                @chenggong="jiazai"
            />
        </div>
    </div>
</template>
