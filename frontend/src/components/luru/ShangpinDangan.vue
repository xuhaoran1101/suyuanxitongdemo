<script setup>
import { reactive, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { chuangjianShangpinDangan } from '../../api/shangpinApi.js';

// 商品批次建档表单：提交后由后端写入台账并同步上链
const emit = defineEmits(['chenggong']);

const tijiaoZhong = ref(false);
const biaodan = reactive({
    suyuanMa: '',
    shangpinMingcheng: '',
    pinpai: '',
    guige: '',
    yuanchandi: '澳大利亚',
    shengchanRiqi: '',
    baozhiqi: '24 个月',
    gongyingshang: '澳大利亚墨尔本工厂',
    beizhu: '',
});

function qingkong() {
    biaodan.suyuanMa = '';
    biaodan.shangpinMingcheng = '';
    biaodan.pinpai = '';
    biaodan.guige = '';
    biaodan.yuanchandi = '澳大利亚';
    biaodan.shengchanRiqi = '';
    biaodan.baozhiqi = '24 个月';
    biaodan.gongyingshang = '澳大利亚墨尔本工厂';
    biaodan.beizhu = '';
}

async function tijiao() {
    if (!biaodan.shangpinMingcheng.trim()) {
        ElMessage.warning('请填写商品名称');
        return;
    }
    tijiaoZhong.value = true;
    try {
        // 建档统一由海外供应商节点出块
        const jieguo = await chuangjianShangpinDangan({ ...biaodan, juese: 'gongyingshang' });
        const shangLian = jieguo.shangLian;
        if (shangLian && shangLian.success) {
            ElMessage.success(`建档成功并已上链（区块 #${shangLian.index}），溯源码：${jieguo.shuju.suyuanMa}`);
        } else if (shangLian && shangLian.cuowu) {
            ElMessage.warning(`已写入本地台账，但上链失败：${shangLian.cuowu}`);
        } else {
            ElMessage.success('商品建档成功');
        }
        emit('chenggong', jieguo.shuju);
        qingkong();
    } catch (err) {
        ElMessage.error(err.message);
    } finally {
        tijiaoZhong.value = false;
    }
}
</script>

<template>
    <el-card class="sy-kapian" shadow="never">
        <template #header>
            <div class="sy-mokuaitoubu">
                <span class="sy-mokuaibiaoti">① 跨境商品批次建档</span>
                <span class="sy-mokuaitishi">建档即上链，溯源码从第一笔记录起可查询</span>
            </div>
        </template>

        <el-form :model="biaodan" label-width="88px" size="default">
            <el-row :gutter="12">
                <el-col :span="12">
                    <el-form-item label="溯源码">
                        <el-input v-model="biaodan.suyuanMa" placeholder="留空自动生成，如 FTP-2026-0001" clearable />
                    </el-form-item>
                </el-col>
                <el-col :span="12">
                    <el-form-item label="商品名称" required>
                        <el-input v-model="biaodan.shangpinMingcheng" placeholder="如 澳洲进口成人奶粉" clearable />
                    </el-form-item>
                </el-col>
                <el-col :span="12">
                    <el-form-item label="品牌">
                        <el-input v-model="biaodan.pinpai" placeholder="如 OzCare 澳可瑞" clearable />
                    </el-form-item>
                </el-col>
                <el-col :span="12">
                    <el-form-item label="规格">
                        <el-input v-model="biaodan.guige" placeholder="如 900g/罐" clearable />
                    </el-form-item>
                </el-col>
                <el-col :span="12">
                    <el-form-item label="原产地">
                        <el-input v-model="biaodan.yuanchandi" clearable />
                    </el-form-item>
                </el-col>
                <el-col :span="12">
                    <el-form-item label="生产日期">
                        <el-date-picker
                            v-model="biaodan.shengchanRiqi"
                            type="date"
                            value-format="YYYY-MM-DD"
                            placeholder="选择日期"
                            style="width: 100%"
                        />
                    </el-form-item>
                </el-col>
                <el-col :span="12">
                    <el-form-item label="保质期">
                        <el-input v-model="biaodan.baozhiqi" clearable />
                    </el-form-item>
                </el-col>
                <el-col :span="12">
                    <el-form-item label="供应商">
                        <el-input v-model="biaodan.gongyingshang" clearable />
                    </el-form-item>
                </el-col>
                <el-col :span="24">
                    <el-form-item label="备注">
                        <el-input v-model="biaodan.beizhu" type="textarea" :rows="2" placeholder="选填，如报关批次、柜号等" />
                    </el-form-item>
                </el-col>
            </el-row>

            <div class="sy-biaodan-jiaobiao">
                <el-button @click="qingkong">清空</el-button>
                <el-button type="primary" :loading="tijiaoZhong" @click="tijiao">建档并上链</el-button>
            </div>
        </el-form>
    </el-card>
</template>

<style scoped>
.sy-mokuaitishi {
    font-size: 12px;
    color: var(--sy-cizi);
}

.sy-biaodan-jiaobiao {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
}
</style>
