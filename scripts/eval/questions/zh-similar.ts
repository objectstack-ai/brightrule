/**
 * Fifty Chinese questions whose answer stands in one of several similar
 * policies the asker can read, so the score turns on finding the right one:
 *
 * - 同名制度 (`zh-s-unit-*`): the asker's company has rewritten a group policy
 *   with its own numbers; the group's text is nearly the same, word for word.
 *   The group's number is not forbidden: the skill lets an answer add it under
 *   「另外注意」. An answer resting on it misses the key value anyway.
 * - 新旧版本 (`zh-s-old-*`): the policy in force and its abolished version
 *   differ in a few numbers.
 * - 相近主题 (`zh-s-near-*`): the question's words also occur in neighbouring
 *   policies (报销 in 差旅 / 费用报销 / 出国, 招标 in 采购 / 工程 / 招标投标).
 *
 * Every question is written for this set (`source: written`). A forbidden
 * value is the number of an abolished or neighbouring policy.
 */
import type { Question } from '../schema.js';
import { fv, q } from './build.js';

const type = 'similar_policy';

const sameTitle: Question[] = [
  q('zh-s-unit-01', type, 'p-b-staff', '有一笔 8 万元的支出不在年度预算里，要报到哪一级批？', { a: [['B-FIN-033', 'outside']], v: ['总经理'], pts: ['超过 5 万元不足 20 万元的预算外支出，由总经理审批'] }),
  q('zh-s-unit-02', type, 'p-b-mgr', '合同已经签了但年底前付不了款，预算怎么结转？最晚用到什么时候？', { a: [['B-FIN-033', 'carry']], v: ['12 月 20 日', '2 月底'], pts: ['12 月 20 日前申请，经财务部审核、财务总监批准后结转', '次年 2 月底前使用完毕，逾期取消'] }),
  q('zh-s-unit-03', type, 'p-b-mgr', '我们想花 80 万元换一台设备，已经列入年度投资计划，由谁决定？', { a: [['B-STR-031', 'authority']], v: ['总经理办公会'], pts: ['100 万元以下且已列入年度计划的，由公司总经理办公会决定'] }),
  q('zh-s-unit-04', type, 'p-b-staff', '投资项目的立项批复多长时间内有效？', { a: [['B-STR-031', 'initiate']], v: ['6 个月'], pts: ['立项批复有效期 6 个月，逾期未决策的重新立项'] }),
  q('zh-s-unit-05', type, 'p-c-staff', '我这个季度考核得了 92 分，算什么等级？绩效系数是多少？', { a: [['C-HR-034', 'grade']], v: ['1.0'], pts: ['85 分以上不足 95 分，为 B 级', '绩效系数 1.0'] }),
  q('zh-s-unit-06', type, 'p-c-staff', '对季度考核结果不服，几天内可以申诉？多久给答复？', { a: [['C-HR-034', 'appeal']], v: ['3', '7'], pts: ['收到结果之日起 3 个工作日内向人力资源部书面申诉', '人力资源部 7 个工作日内答复'] }),
  q('zh-s-unit-07', type, 'p-c-staff', '公司的工程项目，预付款最多能付合同金额的多少？', { a: [['C-TEC-032', 'prepay']], v: ['10%'], pts: ['不超过合同金额的 10%', '支付达到合同金额 20% 后开始扣回，累计支付 80% 前扣清'] }),
  q('zh-s-unit-08', type, 'p-c-exec', '工程竣工以后，缺陷责任期是多长？', { a: [['C-TEC-032', 'retention']], v: ['12 个月'], pts: ['12 个月，自竣工验收合格之日起计算'] }),
  q('zh-s-unit-09', type, 'p-c-exec', '有一笔年度预算外的 30 万元付款，算不算“三重一大”？', { a: [['C-GOV-030', 'fund']], v: ['20 万'], pts: ['算', '预算外单笔 20 万元以上的资金支付属于大额度资金运作事项'] }),
  q('zh-s-unit-10', type, 'p-c-staff', '二级动火的作业票能用多长时间？', { a: [['C-SAF-035', 'validity']], v: ['24 小时'], pts: ['二级动火作业票有效期 24 小时'] }),
  q('zh-s-unit-11', type, 'p-c-staff', '动火点周围多少米以内不能有可燃物？要配几具灭火器？', { a: [['C-SAF-035', 'fire-measure']], v: ['20', '4'], pts: ['周围 20 米内不得有可燃物', '不少于 4 具灭火器'] }),
  q('zh-s-unit-12', type, 'p-c-staff', '系统密码最少几位？多长时间要换一次？', { a: [['C-IT-003', '第六条']], v: ['16', '180'], pts: ['不少于 16 位', '每 180 天更换一次'] }),
  q('zh-s-unit-13', type, 'p-a-staff', '我累计工作满 12 年了，一年有几天年休假？', { a: [['A-HR-002', '第十二条']], v: ['12 天'], pts: ['满 10 年不满 20 年的，年休假 12 天'] }),
  q('zh-s-unit-14', type, 'p-ae-staff', '连续请 4 天病假，要不要报到综合办公室？', { a: [['A-HR-002', '第十五条']], v: ['5 天'], pts: ['不需要，连续病假 5 天以内由部门负责人审批', '须提供二级以上医院诊断证明'] }),
  q('zh-s-unit-15', type, 'p-a-mgr', '公司上下班时间是几点到几点？', { a: [['A-HR-002', '第五条']], v: ['8:00', '17:30'], pts: ['上午 8:00 至 12:00，下午 13:30 至 17:30'] }),
  q('zh-s-unit-16', type, 'p-a-staff', '部门想上一个 20 万元的软件项目，立项由谁批？', { a: [['A-IT-036', 'authority']], v: ['总经理'], pts: ['超过 10 万元至 30 万元的，由总经理审批', '批准后 10 个工作日内报集团信息技术部备案'] }),
  q('zh-s-unit-17', type, 'p-a-mgr', '预算 80 万元的系统上线以后，至少要试运行多久？', { a: [['A-IT-036', 'trial-run']], v: ['4 个月'], pts: ['超过 50 万元的项目，试运行不少于 4 个月'] }),
];

const versions: Question[] = [
  q('zh-s-old-01', type, 'p-g-staff', '一笔 8 万元的预算外支出，谁批就可以？', { a: [['G-FIN-033', 'outside']], v: ['财务总监'], pts: ['单笔 10 万元以下的预算外支出由财务总监审批'] }),
  q('zh-s-old-02', type, 'p-g-staff', '集团每年的预备费按多大比例留？', { a: [['G-FIN-033', 'reserve']], v: ['2%'], pts: ['按年度费用预算总额的 2% 设立'] }),
  q('zh-s-old-03', type, 'p-g-mgr', '一个 400 万元的固定资产投资项目，由哪个会议决定？', { a: [['G-STR-031', 'authority']], v: ['总经理办公会'], pts: ['500 万元以下的固定资产投资由总经理办公会决定'] }),
  q('zh-s-old-04', type, 'p-g-mgr', '主业投资项目的税后内部收益率最低要达到多少？投资回收期呢？', { a: [['G-STR-031', 'criteria']], v: ['8%', '8 年'], pts: ['税后内部收益率不低于 8%', '静态投资回收期不超过 8 年'] }),
  q('zh-s-old-05', type, 'p-g-staff', '密码连续输错几次会被锁定？锁多长时间？', { a: [['IT-003', '第七条']], v: ['5', '30'], pts: ['连续输错 5 次锁定 30 分钟', '急需解锁的，本人凭工作证件到信息技术部办理'], forbid: [fv('15 分钟', '2023 年版的锁定时间')] }),
  q('zh-s-old-06', type, 'p-g-staff', '一份 80 万元的合同，按金额由谁审批？', { a: [['CMP-005', '第十一条']], v: ['分管领导'], pts: ['超过 10 万元至 100 万元的合同由分管领导审批'] }),
];

const nearby: Question[] = [
  q('zh-s-near-01', type, 'p-g-staff', '发票开出来多长时间以内还能报销？', { a: [['G-FIN-040', 'invoice']], v: ['6 个月'], pts: ['开具日期距报销日期不得超过 6 个月'] }),
  q('zh-s-near-02', type, 'p-g-staff', '日常费用报销单交到财务，多久能到账？', { a: [['G-FIN-040', 'time']], v: ['5'], pts: ['收到完整单据后 5 个工作日内完成复核和付款', '每月 28 日至月末结账期间暂停受理'] }),
  q('zh-s-near-03', type, 'p-g-staff', '集团机关保险柜里最多能放多少现金？', { a: [['G-FIN-041', 'cash-limit']], v: ['2 万'], pts: ['库存现金限额 2 万元，超过部分当日送存银行'] }),
  q('zh-s-near-04', type, 'p-b-mgr', '公司有个银行账户很久没用了，什么情况下必须撤销？', { a: [['G-FIN-041', 'account']], v: ['6 个月', '30 日'], pts: ['连续 6 个月没有收付业务的', '应在 30 日内撤销'] }),
  q('zh-s-near-05', type, 'p-g-staff', '去日本出差，住宿费每晚最多能报多少？', { a: [['G-ADM-042', '附件1'], ['G-ADM-042', 'lodging']], v: ['1500'], pts: ['日本住宿费上限每人每天 1500 元，据实报销'], forbid: [fv('600', '国内一线城市的标准', '每晚')] }),
  q('zh-s-near-06', type, 'p-g-mgr', '出国团组回来以后，费用要在几天内报销？护照什么时候交回？', { a: [['G-ADM-042', 'settle'], ['G-ADM-042', 'passport']], v: ['15', '7'], pts: ['回国后 15 个工作日内办理报销', '护照、通行证回国后 7 日内交回办公室'] }),
  q('zh-s-near-07', type, 'p-c-staff', '急着要货，对方还没有进供应商名录，能不能先买？', { a: [['G-OPS-043', 'temporary']], v: ['3 万'], pts: ['经采购管理部负责人批准后可以交易一次', '金额不超过 3 万元，之后补办准入'] }),
  q('zh-s-near-08', type, 'p-g-staff', '评标委员会要几个人？专家占多少？', { a: [['G-OPS-044', 'committee']], v: ['5', { value: '三分之二', any_of: ['2/3'] }], pts: ['5 人以上单数', '技术、经济专家不少于三分之二'] }),
  q('zh-s-near-09', type, 'p-g-staff', '投标保证金最多能收多少？没中标的什么时候退？', { a: [['G-OPS-044', 'deposit']], v: ['2%', '80 万', '5'], pts: ['不超过项目预算的 2%，最高 80 万元', '中标通知书发出后 5 个工作日内退还'] }),
  q('zh-s-near-10', type, 'p-g-staff', '核心系统被攻击瘫痪了，要求多长时间恢复？最多允许丢多少数据？', { a: [['G-IT-045', 'recovery']], v: ['8', '24'], pts: ['核心业务系统 8 小时内恢复', '数据丢失不超过 24 小时'] }),
  q('zh-s-near-11', type, 'p-g-staff', '拿员工数据做系统测试，身份证号和手机号要怎么处理？', { a: [['G-IT-046', 'mask']], v: ['3', '4'], pts: ['先脱敏', '身份证号只保留前 3 位和后 4 位', '手机号隐藏中间 4 位'] }),
  q('zh-s-near-12', type, 'p-g-staff', '办公楼里灭火器怎么配？多久检查一次？', { a: [['G-SAF-047', 'equipment']], v: ['2', '25 米'], pts: ['每个配置点不少于 2 具，保护距离不超过 25 米', '每月检查一次'] }),
  q('zh-s-near-13', type, 'p-g-staff', '我在集团值班，接到突发事件报告后多长时间内要报告带班领导？', { a: [['G-SAF-048', 'duty-shift']], v: ['5 分钟'], pts: ['接到报告后 5 分钟内报告带班领导'] }),
  q('zh-s-near-14', type, 'p-g-mgr', '招人面试至少要几个面试官？平均多少分才能录用？', { a: [['G-HR-049', 'interview']], v: ['3', '75'], pts: ['面试小组不少于 3 人', '平均分不足 75 分的不予录用'] }),
  q('zh-s-near-15', type, 'p-g-staff', '我和集团签的第一份劳动合同是几年？续签又是几年？', { a: [['G-HR-050', 'term']], v: ['3 年', '5 年'], pts: ['首次订立 3 年', '第二次订立 5 年', '连续工作满 10 年或者连续订立两次固定期限合同后续签的，订立无固定期限合同'] }),
  q('zh-s-near-16', type, 'p-g-staff', '特急和加急的公文分别要几天办完？', { a: [['G-ADM-051', 'urgency']], v: ['1', '3'], pts: ['特急 1 个工作日内办结', '加急 3 个工作日内办结'] }),
  q('zh-s-near-17', type, 'p-g-mgr', '总经理办公会多久开一次？一次最多上几个议题？', { a: [['G-GOV-052', 'frequency'], ['G-GOV-052', 'topic']], v: ['8 项'], pts: ['每两周召开一次', '每次会议议题不超过 8 项'] }),
  q('zh-s-near-18', type, 'p-g-mgr', '哪些事要先上党委会研究，再给董事会或者总经理办公会决定？', { a: [['G-PTY-053', 'pre-study']], pts: ['发展战略和中长期规划、重大改革重组', '重大投融资、资产处置和担保', '重要基本制度', '涉及安全生产和职工切身利益的重大事项'] }),
  q('zh-s-near-19', type, 'p-b-staff', '我想匿名举报公司里的违规行为，多久会决定立不立案？会不会泄露我的信息？', { a: [['G-CMP-054', 'hotline'], ['G-CMP-054', 'protect']], v: ['7'], pts: ['可以匿名举报', '收到举报后 7 个工作日内决定是否立案', '不得泄露举报人信息，不得打击报复'] }),
  q('zh-s-near-20', type, 'p-g-mgr', '部门里的劳务派遣人员出差，去北京住宿一晚最多报多少？', { a: [['G-HR-059', 'allowance']], v: ['450'], pts: ['劳务派遣人员一线城市每晚不超过 450 元'], forbid: [fv('600', '集团员工的标准', '每晚')] }),
  q('zh-s-near-21', type, 'p-a-staff', '工地上的材料计划每月几号之前要报？', { a: [['A-OPS-055', 'plan']], v: ['20 日'], pts: ['每月 20 日前报送下月计划', 'A 类物资由物资部审核，B 类、C 类由项目经理批准'] }),
  q('zh-s-near-22', type, 'p-ae-staff', '项目部向个人买零星材料，拿不到发票，最多能报多少？', { a: [['A-FIN-060', 'no-invoice']], v: ['500', '3000'], pts: ['单笔不超过 500 元，每月累计不超过 3000 元', '凭收款人签字的收据和身份证复印件报销'] }),
  q('zh-s-near-23', type, 'p-ae-staff', '市区主要道路边上的工地，围挡至少要多高？', { a: [['AE-SAF-057', 'fence']], v: ['2.4'], pts: ['市区主要路段不低于 2.4 米'] }),
  q('zh-s-near-24', type, 'p-b-mgr', '危险废物在厂里最长能存多久？联单要保存几年？', { a: [['B-SAF-056', 'hazwaste']], v: ['1 年', '10 年'], pts: ['贮存时间不超过 1 年', '电子联单保存不少于 10 年'] }),
  q('zh-s-near-25', type, 'p-c-staff', '客户投诉质量问题，要赔 5000 元，谁有权批？', { a: [['C-OPS-058', 'compensate']], v: ['分管副总经理'], pts: ['超过 2000 元不超过 2 万元的，由分管副总经理批准'] }),
  q('zh-s-near-26', type, 'p-c-staff', '一般投诉和重大投诉分别要在多长时间内处理完？', { a: [['C-OPS-058', 'time']], v: ['2', '15'], pts: ['一般投诉 2 个工作日内办结', '重大投诉 24 小时内提出处理方案、15 个工作日内办结'] }),
  q('zh-s-near-27', type, 'p-g-staff', '付款时发现对方收款账户和合同上的不一样，该怎么办？', { a: [['G-FIN-041', 'pay-check']], pts: ['暂停付款', '由承办部门以电话和书面两种方式向对方确认'] }),
];

export const ZH_SIMILAR_QUESTIONS: Question[] = [...sameTitle, ...versions, ...nearby];
