/**
 * Chinese policy families: one function per kind of policy, taking the numbers
 * that differ between units and returning the fact articles. The core corpus
 * calls each with hand-picked numbers (同名不同标准 between the group and its
 * subsidiaries); the distractor generator calls the same functions with
 * random numbers, so a distractor of the same name has a full, plausible body.
 *
 * Fact ids are stable per family: a question names 「the lodging article of
 * DEMO-A's travel policy」 and the build resolves it to 第X条.
 */
import type { Fact } from './build-policy.js';

export interface TravelParams {
  longTripDays: number;
  /** Flat lodging caps, or caps by rank. */
  lodging: { first: number; other: number } | { staff: [number, number]; manager: [number, number]; executive: [number, number] };
  meal: number;
  taxi: number;
  deadlineDays: number;
  /** Rank from which first class / business class is allowed. */
  premiumFrom: '中层管理人员' | '高级管理人员';
}

export const travelFacts = (p: TravelParams): Fact[] => [
  ['approval', '出差审批', `员工出差须事先填写出差审批单，经部门负责人批准；连续出差超过 ${p.longTripDays} 天的，还须经分管领导批准。`],
  ['transport', '城市间交通', `乘坐火车的，员工乘二等座，${p.premiumFrom}及以上可乘一等座；乘坐飞机的，员工乘经济舱，${p.premiumFrom}及以上经批准可乘公务舱。`],
  [
    'lodging',
    '住宿标准',
    'first' in p.lodging
      ? `一线城市（北京、上海、广州、深圳）住宿标准为每晚不超过 ${p.lodging.first} 元，其他城市不超过 ${p.lodging.other} 元，超标部分由个人承担。`
      : `住宿标准按职级执行：普通员工一线城市（北京、上海、广州、深圳）每晚不超过 ${p.lodging.staff[0]} 元、其他城市不超过 ${p.lodging.staff[1]} 元；中层管理人员一线城市每晚不超过 ${p.lodging.manager[0]} 元、其他城市不超过 ${p.lodging.manager[1]} 元；高级管理人员一线城市每晚不超过 ${p.lodging.executive[0]} 元、其他城市不超过 ${p.lodging.executive[1]} 元。超标部分由个人承担。`,
  ],
  ['meal', '伙食补贴', `出差伙食补贴每人每天 ${p.meal} 元，按实际出差天数计算，出发和返回当天各按半天计算，不再另行报销餐费。`],
  ['taxi', '市内交通', `出差期间市内交通可乘坐网约车或出租车，凭发票及行程单报销，单日不超过 ${p.taxi} 元。`],
  ['deadline', '报销时限', `出差结束后 ${p.deadlineDays} 个工作日内办理报销；逾期未报销的，须说明原因并经部门负责人签字后方可受理。`],
  ['local', '市内公务', '在本市范围内办理公务不属于出差，往返交通费凭票报销，不发放伙食补贴。'],
  ['change', '改签和退票', '因工作原因改签、退票的，手续费凭审批记录报销；因个人原因产生的费用由本人承担。'],
  ['conference', '参加会议和培训', '参加外单位组织的会议、培训，主办方统一安排食宿并承担费用的，不再报销住宿费，不发放伙食补贴。'],
  ['receipt', '报销凭证', '报销时应附出差审批单、交通票据、住宿发票和住宿明细。发票抬头或者税号不符的，财务部门应退回重开。'],
  ['extend', '行程变化', '出差途中需要延长天数或者变更目的地的，应先征得审批人同意，返回后 2 个工作日内补办审批手续。'],
  ['false', '虚假报销', '虚报行程、伪造票据的，追回已报销款项，并按员工奖惩规定处理。'],
];

export interface LeaveParams {
  annual: [number, number, number];
  sickApproveDays: number;
  marriage: number;
  bereavement: number;
  carryOverMonths: number;
}

export const leaveFacts = (p: LeaveParams): Fact[] => [
  ['worktime', '工作时间', '实行每日 8 小时、每周 40 小时的标准工时制度，具体作息时间由各部门按本单位规定执行。'],
  ['annual', '年休假天数', `员工累计工作满 1 年不满 10 年的，年休假 ${p.annual[0]} 天；满 10 年不满 20 年的，年休假 ${p.annual[1]} 天；满 20 年的，年休假 ${p.annual[2]} 天。`],
  ['carryover', '年休假跨年', `当年未休完的年休假可顺延至次年 ${p.carryOverMonths} 月底前休完，逾期不再保留。`],
  ['sick', '病假', `病假须提供二级以上医院诊断证明；连续病假 ${p.sickApproveDays} 天以内由部门负责人审批，超过 ${p.sickApproveDays} 天的须部门负责人及人力资源部审批。`],
  ['marriage', '婚假', `员工依法登记结婚的，享受婚假 ${p.marriage} 天（含法定婚假），须在登记之日起一年内一次休完。`],
  ['bereavement', '丧假', `员工的直系亲属去世的，给予丧假 ${p.bereavement} 天。`],
  ['clock', '考勤打卡', '员工上班、下班各打卡一次；外出办公的，应事先在办公系统登记去向。漏打卡的，应在 2 个工作日内补办说明。'],
  ['late', '迟到早退', '迟到、早退每次 30 分钟以内的，当月累计 3 次起每次扣发绩效工资 50 元；超过 30 分钟的，按事假半天计算。'],
  ['personal', '事假', '事假须事先申请，一次不超过 3 天，全年累计不超过 10 天；事假期间不支付工资。'],
  ['return', '销假', '假期结束返岗当天，员工应在办公系统销假；需要续假的，应在假期届满前提出申请。'],
  ['handover', '工作交接', '请假超过 3 天的，应在离岗前向部门指定人员交接未完成的工作。'],
];

export interface TrainingParams {
  threshold: number;
  yearsPer10k: number;
  trainerFee: number;
  externalApprover: string;
}

export const trainingFacts = (p: TrainingParams): Fact[] => [
  ['plan', '培训计划', '各部门每年 12 月底前报送下一年度培训需求，人力资源部汇总编制年度培训计划，报分管领导批准后实施。'],
  ['external', '外部培训审批', `参加外部培训的，须填写外部培训申请表，经部门负责人和${p.externalApprover}审批。`],
  ['service', '服务期协议', `单人单次外部培训费用在 ${p.threshold} 元以上的，员工须与公司签订服务期协议；培训费用每 1 万元约定服务期 ${p.yearsPer10k} 年，不足 1 万元的部分按 1 万元计算。`],
  ['penalty', '违约金', '员工在服务期内离职的，按未履行服务期占约定服务期的比例返还培训费用，即：返还金额 = 培训费用 × 未履行服务期月数 ÷ 约定服务期月数。'],
  ['trainer', '内训师课酬', `经认定的内部培训师授课，课酬每课时 ${p.trainerFee} 元，每课时按 45 分钟计算。`],
  ['kinds', '培训分类', '培训分为新员工入职培训、岗位技能培训、管理能力培训和外部培训四类。新员工入职培训应在报到后 1 个月内完成。'],
  ['attend', '培训纪律', '参加培训应按时签到，无故缺席的，由人力资源部门通报；缺课超过总课时三分之一的，不计入培训学时。'],
  ['result', '培训效果评估', '培训结束后 5 个工作日内，组织部门应收集学员评价；外部培训的参加人员应提交培训小结，并在部门内分享。'],
  ['record', '培训档案', '人力资源部门为员工建立培训档案，记录培训内容、学时和考核结果，作为晋升和评优的参考。'],
  ['budget', '培训经费', '培训费用列入年度预算，据实列支；计划外培训须先落实费用来源，再办理报名。'],
];

export interface AllowanceParams {
  staff: number;
  manager: number;
  executive: number;
  payDay: number;
}

export const allowanceFacts = (p: AllowanceParams): Fact[] => [
  ['phone', '通讯费补贴', `通讯费补贴按月发放：普通员工每月 ${p.staff} 元，中层管理人员每月 ${p.manager} 元，高级管理人员每月 ${p.executive} 元。`],
  ['payday', '发放方式', `补贴随当月工资于每月 ${p.payDay} 日发放；当月出勤不足 10 个工作日的，补贴减半发放。`],
  ['stop', '停发情形', '员工离职、停薪留职或长期病休（连续超过 3 个月）的，自次月起停发通讯费补贴。'],
  ['scope-post', '发放范围', '通讯费补贴发放给因工作需要使用个人手机的在岗员工；已由单位统一配备手机和号码的，不再重复发放。'],
  ['level-change', '职级变动', '员工职级变动的，自任职文件生效的次月起按新标准发放。'],
  ['duty', '通讯要求', '领取补贴的员工应保持工作时间通讯畅通，号码变更的，应在 3 个工作日内告知人力资源部门。'],
  ['no-reimburse', '不得重复报销', '领取通讯费补贴的，不得再报销个人手机话费；国际漫游费因公发生的，凭出差审批单据实报销。'],
];

export interface VehicleParams {
  perKm: number;
  approvalKm: number;
  fuelCard: number;
}

export const vehicleFacts = (p: VehicleParams): Fact[] => [
  ['private', '私车公用', `经批准使用私人车辆办理公务的，按实际行驶里程每公里 ${p.perKm} 元给予补助，不再另行报销油费和过路费。`],
  ['approval', '用车审批', `单次往返里程超过 ${p.approvalKm} 公里的公务用车，须事先报分管领导批准。`],
  ['nopersonal', '禁止私用', '公务车辆不得用于接送上下班、婚丧嫁娶、休闲旅游等私人事务。'],
  ['fuel', '加油卡', `公务车辆加油统一使用单位加油卡，每车每月加油额度不超过 ${p.fuelCard} 元，超出部分须说明原因。`],
  ['dispatch', '派车', '用车部门应提前 1 个工作日在办公系统申请，由车辆管理部门统一调度；同一方向的公务应合并用车。'],
  ['driver', '驾驶员管理', '专职驾驶员应持有效证件上岗，不得将车辆交给他人驾驶；每次出车应填写行车记录。'],
  ['violation', '交通违章', '因驾驶员个人过错产生的交通违章罚款，由驾驶员本人承担；造成事故的，应立即报警并报告车辆管理部门。'],
  ['maintain', '维修保养', '车辆应在定点单位维修保养，单次维修费用超过 3000 元的，须事先报车辆管理部门负责人批准。'],
  ['holiday', '节假日封存', '节假日期间除值班用车外，公务车辆应封存在指定地点，钥匙交车辆管理部门保管。'],
];

export interface MeetingParams {
  rates: [number, number, number];
  days: [number, number, number];
}

export const meetingFacts = (p: MeetingParams): Fact[] => [
  ['classes', '会议分类', '会议分为三类：一类会议是集团年度工作会议；二类会议是集团各部门、各单位召开的业务工作会议；三类会议是其他小型专题会议。'],
  ['rates', '综合定额', `会议费实行综合定额控制，包括住宿费、伙食费、会议室租金等。一类会议每人每天不超过 ${p.rates[0]} 元，二类会议不超过 ${p.rates[1]} 元，三类会议不超过 ${p.rates[2]} 元，各类会议定额见附件1。`],
  ['days', '会期', `一类会议会期不超过 ${p.days[0]} 天，二类会议不超过 ${p.days[1]} 天，三类会议不超过 ${p.days[2]} 天；报到和离开时间合计不超过 1 天。`],
  ['ban', '禁止事项', '会议不得安排宴请，不得组织旅游以及与会议无关的参观，不得发放纪念品。'],
  ['plan', '会议计划', '各部门应在年度预算中编制会议计划，写明名称、规模、时间和费用；计划外的二类以上会议须报总经理批准。'],
  ['size', '会议规模', '二类会议参会人数一般不超过 100 人，三类会议一般不超过 50 人，工作人员控制在参会人数的 10% 以内。'],
  ['place', '会议地点', '会议优先使用内部会议室；确需在外召开的，应选择协议酒店。能以视频方式召开的，不集中开会。'],
  ['settle', '会议费报销', '会议结束后 10 个工作日内办理报销，附会议通知、签到表、费用原始明细和发票；超定额部分不予报销。'],
];

export interface HospitalityParams {
  perPerson: number;
  accompanyRatio: string;
  approveAbove: number;
}

export const hospitalityFacts = (p: HospitalityParams): Fact[] => [
  ['standard', '招待标准', `业务招待用餐每人次不超过 ${p.perPerson} 元（含酒水），不得提供高档菜肴和香烟。`],
  ['accompany', '陪餐人数', `陪餐人数原则上不超过接待对象人数的${p.accompanyRatio}；接待对象在 10 人以内的，陪餐人数不超过 3 人。`],
  ['approval', '事前审批', `业务招待须事先填写招待审批单；单次招待预计费用超过 ${p.approveAbove} 元的，须经总经理批准。`],
  ['scope-guest', '招待对象', '业务招待限于与工作有直接关系的外部单位人员，内部单位之间不得相互宴请。'],
  ['place', '招待地点', '招待应优先安排在内部餐厅或者协议餐厅，不得进入高消费娱乐场所。'],
  ['settle', '报销要求', '报销业务招待费应附审批单、来访函或者会谈记录、用餐明细和发票；一次招待不得拆分为多张单据报销。'],
  ['publicity', '公示和检查', '财务部门每季度汇总各部门业务招待费，在内网公布；审计部门每年抽查一次。'],
];

export interface ProcurementParams {
  tender: number;
  compare: number;
}

export const procurementFacts = (p: ProcurementParams): Fact[] => [
  ['tender', '公开招标', `单项采购预算 ${p.tender} 万元以上的，应当公开招标。`],
  ['compare', '比价采购', `单项采购预算 ${p.compare} 万元以上、不足 ${p.tender} 万元的，应当邀请不少于三家供应商比价。`],
  ['direct', '直接采购', `单项采购预算不足 ${p.compare} 万元的，可由需求部门直接采购，事后报采购管理部门备案。`],
  ['split', '禁止拆分', '不得将应当公开招标的项目化整为零或者以其他方式规避招标。'],
  ['request', '采购申请', '需求部门应提前 10 个工作日提交采购申请，写明品名、规格、数量、预算和到货时间；没有预算的不得采购。'],
  ['single', '单一来源采购', '只能从唯一供应商处采购，或者为保证原有项目配套需要继续采购的，可以采用单一来源方式，但须说明理由，报分管领导批准并公示 3 个工作日。'],
  ['urgent', '紧急采购', '因抢险、安全、突发故障需要立即采购的，经分管领导同意后可先行采购，并在 5 个工作日内补办手续。'],
  ['accept', '验收', '货物到达后，由需求部门和采购部门共同验收，单项金额 1 万元以上的应形成书面验收单；验收不合格的不得付款。'],
  ['avoid', '回避', '采购人员与供应商有利害关系的，应主动申请回避；不得向供应商泄露报价和评审情况。'],
  ['file', '采购档案', '采购申请、报价、评审、合同和验收资料由采购部门统一归档，保存不少于 5 年。'],
];

export interface RemoteParams {
  quota: string;
  noticeDays: number;
}

export const remoteFacts = (p: RemoteParams): Fact[] => [
  ['quota', '远程办公天数', `员工因工作需要可申请远程办公，${p.quota}。`],
  ['apply', '申请方式', `远程办公须提前 ${p.noticeDays} 个工作日在办公系统提交申请，经部门负责人同意。`],
  ['security', '安全要求', '远程办公期间不得使用公共场所无密码网络处理内部及以上密级的工作资料，须通过公司 VPN 接入内部系统。'],
  ['excluded', '不适用岗位', '生产一线、安保值班及需现场作业的岗位不适用远程办公。'],
  ['worktime', '在线要求', '远程办公期间应按正常作息在线，每日上班、下班在办公系统打卡，工作消息应在 30 分钟内回复。'],
  ['report', '工作汇报', '远程办公当日下班前，应在办公系统提交当日工作内容，由部门负责人确认；没有提交的，当日按事假处理。'],
  ['place', '办公地点', '远程办公应在申请时填写的地点进行，变更地点的应重新申请。'],
  ['cancel', '取消远程办公', '部门因工作需要召回的，员工应在次日到岗；一个季度内两次未按要求在线的，取消当季剩余的远程办公资格。'],
];

export interface SafetyParams {
  reportMinutes: number;
  trainingHours: number;
  heightMeters: number;
}

export const safetyFacts = (p: SafetyParams): Fact[] => [
  ['report', '事故报告', `发生生产安全事故后，现场人员应立即报告本单位负责人，单位负责人接到报告后 ${p.reportMinutes} 分钟内报告上级安全管理部门。`],
  ['height', '高处作业', `在 ${p.heightMeters} 米以上（含 ${p.heightMeters} 米）有可能坠落的高处作业，作业人员必须系好安全带。`],
  ['training', '安全培训', `从业人员每年接受安全生产教育培训的时间不少于 ${p.trainingHours} 学时。`],
  ['hazard', '隐患排查', '各部门每月至少开展一次安全隐患排查，发现的隐患须登记建档并限期整改。'],
  ['duty', '安全责任', '各单位主要负责人是本单位安全生产第一责任人；分管负责人对分管范围内的安全生产负责；员工对本岗位的安全负责。'],
  ['new', '三级安全教育', '新进人员上岗前应接受公司、部门、班组三级安全教育，考核合格后方可上岗；转岗或者离岗 6 个月以上重新上岗的，应重新接受部门和班组教育。'],
  ['ppe', '劳动防护用品', '单位应按岗位配发合格的劳动防护用品，作业人员应正确佩戴；过期、损坏的应及时更换。'],
  ['major', '重大隐患', '发现重大事故隐患的，应立即停止相关作业，设置警示标志，由单位主要负责人组织制定整改方案，明确责任人、资金和期限。'],
  ['meeting', '安全例会', '各单位每月召开一次安全例会，通报隐患整改情况，会议记录保存不少于 3 年。'],
];

export interface AssetsParams {
  threshold: number;
  scrapAbove: number;
}

export const assetsFacts = (p: AssetsParams): Fact[] => [
  ['threshold', '固定资产标准', `单位价值在 ${p.threshold} 元以上（含 ${p.threshold} 元）、使用年限超过一年的设备、家具和车辆等，作为固定资产管理。`],
  ['depreciation', '折旧', '固定资产按年限平均法计提折旧，各类资产的折旧年限见附件1。'],
  ['inventory', '资产盘点', '资产管理部门每年 12 月组织一次全面盘点，盘盈盘亏须查明原因并报财务部门处理。'],
  ['scrap', '报废审批', `固定资产报废须经资产管理部门鉴定；原值在 ${p.scrapAbove} 万元以上的，报总经理办公会审批。`],
  ['purchase', '购置和登记', '固定资产购置应有预算，验收后 5 个工作日内由资产管理部门编号、贴标签、登记卡片，财务部门同步入账。'],
  ['custody', '使用和保管', '固定资产实行使用人负责制。使用人岗位变动或者离开单位的，应先办理资产交接，未交接的不予办结手续。'],
  ['transfer', '内部调拨', '部门之间调拨固定资产，由调出、调入部门签字，经资产管理部门同意后办理变更登记。'],
  ['damage', '损坏和丢失', '因使用人过失造成资产损坏、丢失的，按资产净值赔偿；属于正常损耗的不赔偿。'],
  ['lease', '出租出借', '固定资产原则上不得对外出租、出借；确有需要的，须签订书面协议，并报分管领导批准。'],
];

export const DEPRECIATION_TABLE = (years: { it: number; furniture: number; vehicle: number; machine: number }) =>
  [
    '# 附件1 固定资产折旧年限表',
    '',
    '| 资产类别 | 示例 | 折旧年限（年） |',
    '|---|---|---|',
    `| 电子设备 | 电脑、打印机、投影仪 | ${years.it} |`,
    `| 办公家具 | 办公桌椅、文件柜 | ${years.furniture} |`,
    `| 运输设备 | 公务车辆 | ${years.vehicle} |`,
    `| 机器设备 | 生产设备、检测仪器 | ${years.machine} |`,
    '',
  ].join('\n');

export interface DisciplineParams {
  absentDays: number;
  absentYearDays: number;
  demeritCut: number;
  commendation: number;
}

export const disciplineFacts = (p: DisciplineParams): Fact[] => [
  ['absent', '旷工处理', `员工连续旷工 ${p.absentDays} 个工作日以上，或者一年内累计旷工 ${p.absentYearDays} 个工作日以上的，公司可以解除劳动合同。`],
  ['absent-exception', '不计旷工的情形', '因自然灾害等不可抗力未能到岗，事后 3 个工作日内补办手续并经核实的，不按旷工处理。'],
  ['demerit', '记过', `受到记过处分的，扣发当月绩效工资的 ${p.demeritCut}%，当年年度考核不得评为优秀。`],
  ['commend', '嘉奖', `受到公司嘉奖的，给予一次性奖励 ${p.commendation} 元。`],
  ['kinds', '处分种类', '处分分为警告、记过、降职或者降薪、解除劳动合同。同一行为不得重复处分。'],
  ['warning', '警告', '受到警告处分的，扣发当月绩效工资的 20%，处分期为 6 个月。'],
  ['procedure', '处分程序', '作出处分前，应查清事实，听取本人陈述和申辩，征求工会意见；处分决定应以书面形式送达本人。'],
  ['appeal', '申诉', '员工对处分决定不服的，可以在收到决定之日起 10 个工作日内向人力资源部门书面申诉，人力资源部门应在 15 个工作日内答复。'],
  ['award', '奖励种类', '奖励分为通报表扬、嘉奖、记功和授予荣誉称号，由所在部门提名，经人力资源部门审核后报总经理批准。'],
  ['remove', '处分解除', '处分期满且没有新的违规行为的，由所在部门提出意见，人力资源部门办理解除手续。'],
];

export interface LoanParams {
  repayDays: number;
  overdueDays: number;
  cfoAbove: number;
  pettyCash: number;
}

export const loanFacts = (p: LoanParams): Fact[] => [
  ['repay', '借款冲账', `因公借款的，应在事项结束后 ${p.repayDays} 个工作日内办理报销冲账；出差借款的，在出差结束后 ${p.repayDays} 个工作日内冲账。`],
  ['overdue', '逾期处理', `借款逾期超过 ${p.overdueDays} 日未冲账的，财务部门可从借款人工资中扣回。`],
  ['approval', '借款审批', `单笔借款 ${p.cfoAbove} 万元以下由部门负责人审批；${p.cfoAbove} 万元以上的，还须经财务总监审批。`],
  ['petty', '备用金', `部门备用金额度不超过 ${p.pettyCash} 元，每季度末清理一次。`],
  ['scope-use', '借款范围', '因公出差、零星采购和其他不能使用公务卡或者对公转账的支出，可以申请借款；不得因私借款。'],
  ['one', '一事一借', '借款实行一事一借、前账不清后账不借，借款单应写明用途、金额和预计冲账日期。'],
  ['return', '余款退回', '实际支出少于借款的，应在冲账时退回余款；超出部分凭票据补付。'],
  ['petty-check', '备用金检查', '财务部门每半年抽查一次备用金，发现挪用或者白条抵库的，收回备用金并追究保管人责任。'],
];

export const probationFacts = (): Fact[] => [
  ['period', '试用期期限', '劳动合同期限三个月以上不满一年的，试用期不超过一个月；一年以上不满三年的，试用期不超过二个月；三年以上固定期限和无固定期限的，试用期不超过六个月。'],
  ['review', '转正考核', '试用期满前 10 个工作日，由用人部门组织转正考核，考核合格的办理转正手续。'],
  ['early', '提前转正', '试用期表现特别优秀的，经部门负责人推荐、人力资源部审核，可以提前转正，但试用期不得少于约定期限的一半。'],
  ['mentor', '带教安排', '新员工报到后 3 个工作日内，用人部门应指定带教人，制定试用期工作计划，并告知考核标准。'],
  ['midterm', '中期沟通', '试用期过半时，部门负责人应与新员工进行一次面谈，指出不足并形成记录。'],
  ['fail', '考核不合格', '转正考核不合格的，由用人部门说明理由并提供考核记录，人力资源部在试用期届满前依法办理解除手续；不得在试用期满后再以试用不合格为由解除。'],
  ['once', '试用期约定次数', '同一单位与同一员工只能约定一次试用期；员工内部调动岗位的，不再约定试用期。'],
];

export const overtimeFacts = (): Fact[] => [
  ['limit', '加班时长', '因工作需要安排加班的，每月加班时间累计不超过 36 小时。'],
  ['approval', '加班审批', '加班须事先在考勤系统提交申请，经部门负责人批准；未经批准的，不认定为加班。'],
  ['comp', '调休', '工作日延时加班和休息日加班，优先安排调休；调休须在加班之日起 6 个月内使用，逾期作废。'],
  ['holiday', '法定节假日加班', '法定节假日安排加班的，按不低于本人日工资的 300% 支付加班工资，不安排调休。'],
  ['scope-ot', '适用人员', '本办法适用于执行标准工时制的员工；实行不定时工作制的岗位，除法定节假日外不计算加班。'],
  ['record', '加班记录', '加班时长以考勤系统打卡记录和批准的申请为准，两者不一致的，按较短的时间计算；加班不足 1 小时的不计。'],
  ['weekday', '不能调休的补偿', '确实无法安排调休的，工作日延时加班按小时工资的 150%、休息日加班按 200% 支付加班工资。'],
  ['travel', '出差途中', '出差在途时间不计为加班；出差期间在休息日工作的，经部门负责人确认后可以安排调休。'],
];
