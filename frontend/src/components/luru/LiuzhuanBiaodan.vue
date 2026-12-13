<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { tijiaoSuyuanShijian } from '../../api/suyuanApi.js';
import { jueseXuanxiangLiebiao, huanjieMingchengZidian, syHuoquJuesePeizhi } from '../../peizhi/jueseZidian.js';

// 流转事件录入：选择角色后只允许该角色职责范围内的环节
const props = defineProps({
    shangpinLiebiao: {
        type: Array,
        default: () => [],
    },
});

const emit = defineEmits(['chenggong']);

const tijiaoZhong = ref(false);
const biaodan = reactive({
    suyuanMa: '',
    juese: 'gongyingshang',
    huanjie: 'chuchang_beian',
    didian: '澳大利亚墨尔本工厂',
    beizhu: '',
});

// 当前角色可写入的环节列表
const huanjieXuanxiang = computed(() => {
    const peizhi = syHuoquJuesePeizhi(biaodan.juese);
    if (!peizhi) {
        return [];
    }
    return peizhi.yunxuHuanjie.map((bianma) => ({
        bianma,
        mingcheng: huanjieMingchengZidian[bianma] || bianma,
    }));
});

// 切换角色时，环节与地点联动到该角色的默认值
watch(() => biaodan.juese, (juese) => {
    const peizhi = syHuoquJuesePeizhi(juese);
    if (!peizhi) {
        return;
    }
    biaodan.huanjie = peizhi.yunxuHuanjie[0] || '';
    biaodan.didian = peizhi.morenDidian;
});

async function tijiao() {
    if (!biaodan.suyuanMa.trim()) {
        ElMessage.warning('请选择或输入溯源码');
        return;
    }
    if (!biaodan.huanjie) {
        ElMessage.warning('请选择流转环节');
        return;
    }
    tijiaoZhong.value = true;
    try {
        const jieguo = await tijiaoSuyuanShijian({
            suyuanMa: biaodan.suyuanMa.trim(),
            huanjie: biaodan.huanjie,
            juese: biaodan.juese,
            didian: biaodan.didian,
            beizhu: biaodan.beizhu,
        });
        ElMessage.success(`${jieguo.jiedianMingcheng} 出块成功：区块 #${jieguo.qukuai.index} · ${jieguo.huanjieMingcheng}`);
        emit('chenggong', jieguo);
        biaodan.beizhu = '';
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
                <span class="sy-mokuaibiaoti">② 流转事件上链</span>
                <span class="sy-mokuaitishi">后端自动签名并路由到对应角色节点出块</span>
            </div>
        </template>

        <el-form :model="biaodan" label-width="88px">
            <el-row :gutter="12">
                <el-col :span="24">
                    <el-form-item label="溯源码" required>
                        <el-select
                            v-model="biaodan.suyuanMa"
                            filterable
                            allow-create
                            default-first-option
                            placeholder="选择已建档批次，或直接输入新溯源码"
                            style="width: 100%"
                        >
                            <el-option
                                v-for="shangpin in shangpinLiebiao"
                                :key="shangpin.suyuanMa"
                                :label="`${shangpin.suyuanMa} · ${shangpin.shangpinMingcheng}`"
                                :value="shangpin.suyuanMa"
                            />
                        </el-select>
                    </el-form-item>
                </el-col>
                <el-col :span="12">
                    <el-form-item label="操作角色" required>
                        <el-select v-model="biaodan.juese" style="width: 100%">
                            <el-option
                                v-for="xiang in jueseXuanxiangLiebiao"
                                :key="xiang.juese"
                                :label="xiang.mingcheng"
                                :value="xiang.juese"
                            />
                        </el-select>
                    </el-form-item>
                </el-col>
                <el-col :span="12">
                    <el-form-item label="流转环节" required>
                        <el-select v-model="biaodan.huanjie" style="width: 100%">
                            <el-option
                                v-for="xiang in huanjieXuanxiang"
                                :key="xiang.bianma"
                                :label="xiang.mingcheng"
                                :value="xiang.bianma"
                            />
                        </el-select>
                    </el-form-item>
                </el-col>
                <el-col :span="12">
                    <el-form-item label="操作地点">
                        <el-input v-model="biaodan.didian" clearable />
                    </el-form-item>
                </el-col>
                <el-col :span="12">
                    <el-form-item label="备注">
                        <el-input v-model="biaodan.beizhu" placeholder="选填，如柜号、查验结论" clearable />
                    </el-form-item>
                </el-col>
            </el-row>

            <div class="sy-biaodan-jiaobiao">
                <el-button type="primary" :loading="tijiaoZhong" @click="tijiao">提交并挖矿上链</el-button>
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
}
</style>
