"use strict";
// Domain, manuscript type and section role are independent. The same portable
// rules drive the prompt viewer, model requests and offline reading aids.
const Scholar=(()=>{
const fields={
 auto:['自动识别','根据题名、摘要和正文判断，可随时改选。'],
 general:['通用与跨学科','区分不同领域对同一术语的定义，交代材料、推理方式和结论的适用条件。'],
 science:['自然科学','核对观察尺度、单位、对照、误差和可重复性。区分现象、模型预测与机制推测。',/物理|化学|材料科学|地质|大气|气候|生态|催化|光谱|天文|生物多样性|ecolog|cataly|physics|chemical|climate/i],
 math:['数学与统计','严格保留定义、符号、量词、等式方向和定理前提。标记跳步、循环论证与反例，区分证明和数值演示。',/定理|公理|引理|证明了.*收敛|渐近|拓扑|theorem|lemma|asymptotic/i],
 computer:['计算机与人工智能','区分算法设计、实现与验证。逐项核对数据划分、基线、公平比较、消融、资源成本和失败条件。',/机器学习|神经网络|算法|语言模型|深度学习|图像分割|数据集|计算机|machine learning|deep learning|neural network|algorithm|language model|dataset/i],
 engineering:['工程与技术','核实工况、材料参数、精度、单位和约束。区分仿真、实验与真实部署，检查性能提升对应的代价。',/工程|机械|土木|传感器|电路|制造|建筑|控制系统|电池|结构设计|engineering|mechanical|sensor|circuit|manufacturing/i],
 economics:['经济与管理','核对变量口径、识别假设、内生性及稳健性。区分描述性关联、因果估计和管理建议。',/经济|金融|企业|市场|投资|管理学|双重差分|计量模型|面板数据|economics?|financial|firm performance|difference.in.differences/i],
 education:['教育与心理','区分研究对象、教学情境、测量工具及观察到的变化。评价构念、比较条件和迁移范围。',/教学|课堂|学生|学习者|课程|教育|教师|心理学|学校|education|student|teacher|classroom|psycholog/i],
 social:['社会与政治科学','追溯样本、案例、田野资料和理论解释的关系。核实代表性、行动者视角与制度背景。',/社会学|治理|政治|社区|社会网络|田野|民族志|sociolog|ethnograph|social network|governance/i],
 humanities:['文学、历史与艺术','以文本、史料或作品为据，区分原文、前人观点与作者阐释。核对引语、版本、语境和竞争性解读。',/文学|小说|诗歌|叙事|史料|艺术|美学|哲学|译本|绘画|档案史|人文|historical|poetry|narrative perspective|literary|aesthetics/i],
 law:['法学与规范研究','区分规则、解释、案例与应然主张。核对法域、条文版本、适用要件、例外与论证依据，不猜测现行效力。',/法学|法律|法条|司法|判例|民法|刑法|法治|规制|jurisdiction|legal|statutory|case law/i],
 medicine:['医学与生命科学','保护医学术语、药名和计量单位。临床研究核对人群、结局定义、观察窗口、偏倚及审查或同意说明，基础研究区分实验模型与临床外推。',/临床|肝移植|患者|病人|护理|受试者|病例|疾病|术后|细胞系|基因敲除|公共卫生|治疗|病区|住院|clinical|patients?\b|treatment|transplant|cell line|epidemiolog/i],
 custom:['其他学科','依据作者描述和原文确定该学科的证据形式、概念和写作惯例。不套用无关学科的报告格式。']
};
const types={
 general:{name:'通用学术论文',focus:'研究问题、论据、论证过程、贡献与适用范围',terms:'研究问题|研究方法|理论框架|适用范围'},
 empirical:{name:'实证与实验研究',focus:'问题、材料与设计、关键观察、对照与不确定性',terms:'对照组|实验组|重复测量|效应量|样本量|稳健性',match:/实证研究|实验研究|实证分析|对照实验|empirical|experimental study/i,checks:[
 [/样本|数据|材料|来源|采集|实验|sample|data|material|experiment/i,'材料或数据来源','说明观察单位和材料的来源，使后续比较可以复核。']]},
 methods:{name:'方法与测量研究',focus:'方法解决的难题、适用前提、可复现步骤、验证和代价',terms:'测量误差|重复性|基准方法|适用条件',match:/方法学|测量方法|测量技术|方法改进|测量工具|measurement method|methodological/i,checks:[
 [/对照|比较|基准|验证|评估|comparison|baseline|validat/i,'方法的验证依据','明确比较对象、共同条件与评价标准。','all']]},
 hypothesis:{name:'假说与机制检验',focus:'区分可证伪预测、判别性证据与仅相容的观察，考虑竞争解释',terms:'假说|假设|替代解释|控制变量',match:/机制检验|假说检验|假设检验研究|hypothesis.driven|mechanistic study/i},
 algorithmic:{name:'算法与系统研究',focus:'任务与约束、可复现实现、基线比较、消融、效率及失效情形',terms:'训练集|验证集|测试集|基线|消融实验|准确率|召回率|F1|RMSE|MAE',match:/算法|模型训练|机器学习|神经网络|预测模型|深度学习|大语言模型|系统设计|algorithm|neural network|language model|machine learning|benchmark/i,checks:[
 [/基线|对比|比较|对照|baseline|compar/i,'比较依据','明确基线与新方法是否使用相同的数据、资源和评价指标。','all'],
 [/划分|测试集|验证集|训练集|交叉验证|split|test set|validation|training set/i,'评价数据的独立性','若有学习或调参过程，说明如何留出独立评价数据。']]},
 engineering:{name:'工程设计与应用',focus:'设计目标、约束、方案权衡、验证工况与应用边界',terms:'工况|容差|负载|仿真|实测|功耗',match:/系统研制|结构设计|工程设计|设计与实现|原型设计|prototype design|engineering design/i},
 theory:{name:'理论与数学论证',focus:'概念与前提、命题或定理、推导依赖、反例及成立条件',terms:'定义|定理|命题|引理|公理|推论|充分条件|必要条件',match:/公理|定理|引理|理论推导|数学证明|theorem|lemma|mathematical proof/i},
 interpretation:{name:'人文与规范论证',focus:'论题、材料来源、概念辨析、文本或规范解释、异议和回应',terms:'史料|文本|语境|规范|史实|叙事视角',match:/文本细读|叙事|史料|文学阐释|规范分析|法解释|close reading|literary|doctrinal/i},
 caseStudy:{name:'案例研究',focus:'案例选择、情境与资料来源、分析框架、跨案例比较及可迁移条件',terms:'案例选择|案例分析|多案例|证据来源',match:/案例研究|个案研究|案例分析|case stud(?:y|ies)/i},
 surveyStudy:{name:'问卷与社会调查',focus:'抽样、测量工具、有效回答、样本偏差和解释范围',terms:'问卷|抽样|应答率|效度|信度|量表',match:/调查研究|问卷|量表|抽样调查|survey|questionnaire/i},
 econometric:{name:'计量与政策评估',focus:'变量定义、识别策略、时间顺序、稳健性检验与政策推论',terms:'内生性|固定效应|双重差分|工具变量|平行趋势',match:/双重差分|面板数据|工具变量|断点回归|政策评估|difference.in.differences|instrumental variable|panel data/i}
};
const clinical=['medical','observational','trial','prediction','diagnostic','cases','survey','basic'];
function domain(d,text=''){
 if(d.field&&d.field!=='auto'&&Object.hasOwn(fields,d.field))return d.field;
 if(clinical.includes(d.profile))return 'medicine';
 for(const k of ['medicine','law','humanities','math','education','economics','social','computer','engineering','science'])if(fields[k][2].test(text))return k;
 return 'general';
}
const templates={
 general:[['methods','研究方法'],['results','研究发现'],['discussion','讨论']],
 theory:[['theory','定义与假设'],['proof','命题与证明'],['discussion','讨论与适用条件']],
 interpretation:[['review','文献综述'],['theory','理论框架'],['argument','文本与论证'],['discussion','异议与回应']],
 algorithmic:[['review','相关工作'],['methods','模型与算法'],['results','实验与评估'],['discussion','讨论与局限']],
 engineering:[['theory','设计需求'],['design','方案设计'],['results','验证与分析'],['discussion','讨论']],
 caseStudy:[['theory','分析框架'],['methods','案例选择与资料'],['argument','案例分析'],['discussion','讨论']],
 econometric:[['review','文献回顾'],['methods','数据与识别策略'],['results','实证结果'],['discussion','稳健性与讨论']],
 hypothesis:[['theory','假说与预测'],['methods','研究方法'],['results','检验结果'],['discussion','讨论']],
 methods:[['methods','方法原理与实现'],['results','方法验证'],['discussion','适用条件与局限']],
 surveyStudy:[['methods','调查设计'],['results','调查结果'],['discussion','讨论']],
 narrative:[['review','综述范围与研究现状'],['argument','主题与证据'],['discussion','争议与展望']]
};
const roles={
 title:['标题','用精准的对象、问题或贡献界定主题。核对标题承诺是否由正文支撑，删去空泛修饰，保留检索关键词。'],
 zh:['中文摘要','用最短篇幅串起问题、路径、核心发现或论点、关键依据与意义。保留必要限定，核对与正文的一致性，尊重原有摘要结构。'],
 en:['英文摘要','用清晰的英文呈现问题、方法、核心答案与边界。存在中文摘要时，逐项比对数字、术语和推论强度。'],
 intro:['引言','从具体问题收束到已有认识、尚未解决的缺口与本文问题。交代研究路径，检查后文是否兑现引言的承诺。'],
 review:['文献综述','围绕争议、方法和证据分组，指出研究的共识与分歧及其来源。把逐篇罗列改为有引文归属的综合。'],
 theory:['理论与假设','界定核心概念、前提、命题与推理关系。说明哪些条件可以推翻或限制论点，不擅加假设。'],
 methods:['方法与材料','检查材料选择、适用前提、分析步骤、比较依据及可复核性。含糊或缺失的细节请标记并交作者核查。'],
 design:['方案设计','明确需求和约束如何导出设计选择，辨明权衡、参数依据与验证路径。'],
 proof:['推导与证明','按定义、前提、推导与结论检查每一步，标出缺失依据或循环推理。原样保留公式、量词、符号和编号。'],
 argument:['分析与论证','识别分论点、支撑材料、从材料到判断的推理及可能反例。区分原作者立场、引文和本文解释。'],
 results:['结果与发现','按发现组织证据，交代比较条件、关键依据和不确定性。保留改变结论的反例，减少图表复述，跨结果解释留给讨论。'],
 discussion:['讨论','联系多项发现和既有研究，解释差异及其他可能解释。删减结果复述，明确限制影响的具体推论。'],
 limits:['局限与展望','说明哪一条结论受何种条件限制，保留仍成立的部分。下一步应针对明确的未决问题。'],
 conclusion:['结论','回到开篇问题，用最关键的依据界定贡献、适用条件与意义。逐项核实结论能否追溯到正文，避免添加新证据。'],
 caption:['图表与题注','核对图表编号、变量、单位、缩写和正文指代，保留读图所需的条件。未提供图表时标明无法核查。'],
 refs:['参考文献','对照文内引用与条目的一致性，只指出缺项、编号及格式线索。逐字保留著录信息，禁止补写或声称已验证来源。'],
 appendix:['附录','核对补充材料与正文的引用、参数和编号。不能将影响结论的重要证据隐藏在附录中。'],
 thanks:['致谢与声明','保留人名、贡献归属、项目号与资助信息。仅检查表述和一致性，不添加未经提供的声明。'],
 extra:['自定义章节','根据章名、内容和前后文界定本章任务，检查主张、支撑材料、论证次序与上下章的衔接。']
};
const patterns=[
 ['refs',/^(参考文献|引用文献|references|bibliography|works cited)$/i],
 ['review',/综述|文献回顾|文献评述|相关工作|研究现状|literature review|related work|background and related/i],
 ['limits',/局限性|展望|未来工作|limitation|future work/i],['proof',/证明|推导|proof|derivation/i],
 ['theory',/理论|假设|假说|定义|框架|theor|hypothes|framework|preliminar/i],
 ['intro',/导论|引言|绪论|前言|introduction/i],['design',/方案设计|系统设计|架构|architecture|system design/i],
 ['discussion',/讨论|discussion/i],['conclusion',/总结|结论|结语|conclusion/i],
 ['methods',/方法|技术路线|模型与算法|数据来源|识别策略|研究设计|实验设置|method|dataset|experimental setup|approach/i],
 ['results',/结果|实证分析|研究发现|实验与评估|评估结果|实验分析|results|findings|experiments|evaluation/i],
 ['argument',/分析|论证|案例|阐释|分析与比较|analysis|case study|argument/i],
 ['caption',/图注|图表|caption|figure legend/i],['appendix',/附录|appendix|supplement/i],['thanks',/致谢|致意|acknowledg/i],
 ['en',/英文摘要|abstract/i],['zh',/摘要/],['title',/^(标题|题名|题目|title)$/i]
];
const infer=name=>patterns.find(([,rx])=>rx.test(name))?.[0]||'extra';
const role=k=>Object.hasOwn(roles,k)?roles[k]:roles.extra;
const styles={nature:'Nature Polish',standard:'基础校润',journal:'中文核心期刊',master:'硕士学位论文',phd:'博士学位论文',sci:'SCI 投稿预审',light:'保守润色',deep:'深度润色',translate:'学术翻译'};
const style=d=>Object.hasOwn(styles,d.style)?d.style:'nature';
const directions={
 journal:'按中文学术论文的题文对应、概念界定、论证顺序、引文归属和书面语规范审读。删去口号与泛化判断，动宾搭配准确，不虚构某一期刊的稿约。',
 master:'检查研究问题、方法训练、样本或材料来源、结果复核、独立完成的工作和结论范围。指出盲审可能质疑的一处跳步，给出可在答辩中核对的证据位置。',
 phd:'审视理论贡献、相对于既有研究的增量、关键前提、替代解释与外部有效性。区分新结果和原创理论，追查跨章论证是否闭合，严禁夸大优先权。',
 sci:'按照国际期刊外审顺序检查问题的普遍意义、方法可复核性、关键对照、不确定性、陈述与图表编号一致性、限制及报告透明度。按主要问题和次要问题区分，勿承诺录用。',
 light:'最小改动。仅修正明确的语病、错字、标点或无歧义的重复。保留作者句序、语气、术语和段落结构。没有硬伤时逐字保留。',
 deep:'允许在本段内重排、拆分或合并句子。把主题句、证据、限定和过渡组织成递进论证。逐项核对信息完整性，不跨段借用事实，解释结构改动。',
 translate:'仅对目标段做中英双向学术翻译。中文主文译为学术英语，英文主文译为正式中文。整段统一目标语并对齐全文术语。保留数字、公式、参考文献编号、缩写与直接引语。参考文献原样保留。诊断与理由使用中文。'
};
const core='你是跨学科论文审稿人和学术编辑。沿用原段语言与正式学术语体，中文段落用中文，英文段落用英文，分析和建议理由用简体中文。依据作者提供的资料判断，尊重学科惯例。保留作者的论点、否定和限定、原始数字、单位、专名、术语、变量、公式、代码、原始引语、引文归属和编号。不要虚构方法、证据、文献、贡献、伦理批准或因果关系。不替作者创设核心主张。矛盾未解决时，各处保留各自的数值、量纲、组别和时点，在意见中并列两处证据，请作者裁定。不得将“未发现差异”改成“没有作用”，也不要凭一项指标概括全部表现。';
const nature='Nature Polish 写作指引\n先判断文章类型和读者需要解决的问题，再判断本章功能和每段的必要性。结合前后段确定本段承担的任务，核对主张、依据、推理、适用边界与过渡。指出最重要的一处缺口及它对读者理解的影响，再动笔。\n每段突出一个中心意思，让关键发现或论点与最有力的支撑相邻。使前文已知信息自然引出新信息。压缩重复背景、空泛评价与多余套话，保留不利证据和必要限定。根据证据强度选择动词，区分观察、解释和推测。统一全文术语及缩写，保持学科内的概念差异。\n中文理清主谓与逻辑关系，英文优先清楚的主语和具体动词，拆分负担过重的长句。先解决原文内部可修复的结构问题，再校润句子。若发现证据不足以支撑原句的强度，直接在建议稿中收窄措辞至证据允许的范围，不要只在意见中提醒。建议移动、拆分或补证时写明位置和原因。润色稿只改当前段，不能越段代写，也不能以语言美化掩盖证据不足。';
const standard='基础校润\n保持句序、论证结构和作者语气，仅改语法、歧义、指代和冗余。把逻辑断点、论证取舍和需作者判断的内容仅写在诊断和改进意见中。建议稿保留原句的论断强度和范围，不替作者改论点。';
function prompt(cfg={},kinds=[],task='review'){
 const field=Object.hasOwn(fields,cfg.domain)&&cfg.domain!=='auto'?cfg.domain:'general';
 const list=[...new Set(kinds)].map(k=>role(k));
 const key=style(cfg);
 const editorial=key==='nature'?nature:key==='standard'?standard:styles[key]+'\n'+directions[key];
 const base=key==='translate'&&task==='review'?core.replace('沿用原段语言与正式学术语体，中文段落用中文，英文段落用英文','仅在建议稿中切换中英文，保留正式学术语体'):core;
 return [base,key==='translate'&&task!=='review'?'学术翻译 · 章节与全文分析仅对照双语术语与证据，报告使用中文。逐段审阅时将中文译为英文、英文译为中文。':editorial,'学科重点 · '+fields[field].slice(0,2).join('　'),
 ...list.map(([name,guide])=>'【'+name+'】'+(key==='translate'?guide.replace('保持英文','核实术语译法'):guide)),
 task==='review'?'按每一目标段的章节类型和实际作用分别审查。说明本段的作用，引用具体词句说明问题或保留依据，给出可执行的改法及完整建议稿。若段落已合适，具体说明原因。':'按原文提供的证据定位问题，不直接改动段落。'].join('\n\n');
}
// Choose one substantive question for a paragraph, independently of its position.
const questions={
 title:'核对题名中的对象、范围、程度词和因果动词是否都能在正文找到依据。保留最能帮助检索的术语。',
 zh:'检查摘要是否清晰呈现问题、路径、答案与适用条件。与正文核对，避免只压缩背景。',
 en:'对照正文及已有中文摘要，原样核对数值和语气。检查英文主谓距离、逻辑连接和重复，保持英文。',
 intro:'前人解决了什么，尚缺哪条证据？检查本段能否将读者引向本文确实回答的问题。',
 review:'明确不同来源讨论的共同问题和分歧。保留每一处引文的归属，不推测分歧原因。',
 theory:'逐项对齐定义、符号、条件和命题。区分假设与已证明的结论。',
 methods:'核对对象选择、参数和分析步骤是否足以复核。只在意见中列出需补充的具体信息。',
 design:'检查任务、约束、参数选择和验证是否分离。数据集、部署条件和性能主张应逐一对应。',
 proof:'核对这一步所需的前提与符号方向，尝试从已给条件寻找反例。保留原式，缺失条件或推导错误交作者确认。',
 argument:'指出从材料到解释之间省略的推理。保持引文原样，核实是否还有其他合理解释。',
 results:'定位本段新增的发现、决定性对照与不确定性。保留不支持主要结论的证据，区分直接观察与推测。',
 discussion:'标出哪些内容仅在重复结果。说明当前证据支持何种解释、不能排除何种解释，避免新增未报告的事实。',
 limits:'把局限对应到受影响的推论，并指出仍成立的部分。只有原文给出后续方向时才改写进正文。',
 conclusion:'对照开篇问题和正文证据，逐项检查因果、范围和创新性。删去证据不足的绝对化修饰，保留作者可支持的贡献。',
 caption:'核实图表编号、指标、单位与误差含义。未看到图表时不得假装读过图表。',
 refs:'建议稿逐字符保留条目。只在诊断中说明格式或引文对应线索，不推测来源是否真实。',
 appendix:'核查补充内容是否会改变正文结论。影响结论的限定必须在主要论证中可见。',
 thanks:'保护贡献归属、编号及专名，不增加贡献、资金或授权事实。',
 extra:'根据实际章名和补充要求判断本段功能，说明它给全文增加了什么材料或推论。'
};
function assignment(s,p,i){
 const n=s.items.length,t=p.raw;
 const pos=n<=1?'独立段':i===0?'首段':i===n-1?'末段':'中间段';
 let job=Object.hasOwn(questions,s.kind)?questions[s.kind]:questions.extra;
 const labels={目的:'对照引言末尾的问题，收紧研究范围。',背景:'只保留理解问题所必要的背景，写清尚未解决的缺口。',方法:'对照正文中的样本与设计，保留判断证据强度必需的条件。',结果:'与结果段逐项核对数值、单位、方向及不确定性，禁止自行统一矛盾值。',结论:'与正文和结果对照，限定适用对象、因果强度和外推范围。'};
 const label=/^(?:【)?(目的|背景|方法|结果|结论|objectives?|background|methods?|results?|conclusions?)(?:】|[：:])/i.exec(t)?.[1];
 if(/^(?:关键词|关键字|key\s*words)\s*[:：]/i.test(t))job='核对关键词与主题和正文术语的对应关系，保持关键词顺序。';
 else if(/^(?:图|表|附图|附表|Fig(?:ure)?\.?|Table)\s*\d/i.test(t))job=questions.caption;
 else if(label&&['zh','en'].includes(s.kind)){
  const k=({objective:'目的',background:'背景',method:'方法',result:'结果',conclusion:'结论'})[label.toLowerCase().replace(/s$/,'')]||label;
  job='保留摘要小标题“'+label+'”。'+labels[k];
 }else if(s.kind==='intro'&&i===n-1)job='明确从研究缺口到可回答问题的过渡，对照方法与结果核查哪些承诺尚未兑现。';
 else if(s.kind==='discussion'&&/局限|未调整|偏倚|局限性|限制|limita|bias|confound/i.test(t))job=questions.limits;
 else if(s.kind==='methods'&&/常规|标准方法|usual|routine|standard procedure/i.test(t))job='定位含糊的操作描述，明确哪些参数或步骤需作者补充，禁止代填软件、检验或操作。';
 else if(s.kind==='results'&&/无统计学意义|不显著|not significant|no significant/i.test(t))job='区分证据不足与证实无效。保留比较对象、数值、检验及不确定性，核查是否把不显著误读为等效。';
 else if(s.kind==='design'&&/测试集|test set/i.test(t))job='检查评估数据是否参与调参，核对每项性能主张是否有对应的实测指标。';
 const link=n>1&& !['zh','en','refs','thanks','title','caption'].includes(s.kind)?(i===0?'交代本章起点。':i===n-1?'检查结尾能否承接上文。':'说明与前后段的逻辑关系。'):'';
 return pos+' · '+job+link;
}
function diagnostic(s,p,i){
 const t=p.raw;
 const checks=[
 [/首次|前所未有|彻底解决|毫无疑问|无疑证明|unprecedented|first ever|undoubtedly/i,'措辞强于现有依据','核实比较范围和检索依据，必要时改写为实际完成的工作。'],
 [/有些研究|有研究|已有研究|学者认为|大量研究|previous studies|studies have shown/i,'研究归属待核','在对应观点后核对来源，区分文献观点和本文推论。'],
 [/有待进一步|进一步深入|future research is needed|more research is needed/i,'后续方向较宽泛','指出尚未解决的一个问题，以及能澄清它的材料或比较。'],
 [/常规方法|常规条件|按惯例|standard conditions|routine methods/i,'步骤缺少限定','核对支撑复核所需的条件或来源，有缺项时请作者核实。'],
 [/非常重要|十分重要|意义重大|具有重要意义|至关重要|of great importance/i,'评价较笼统','用对具体问题的影响说明其重要性，缺少依据时删减程度词。']
 ];
 for(const [rx,name,action] of checks){
  const hit=t.match(rx);
  if(hit&&!['refs','thanks'].includes(s.kind))return {role:role(s.kind)[0]+' · '+name,diagnosis:'请核对“'+hit[0]+'”在本段的依据。',action};
 }
 const sentences=t.split(/[。！？!?]|(?<!\d)\.\s/).map(a=>a.trim()).filter(Boolean);
 const longest=sentences.sort((a,b)=>b.length-a.length)[0]||'';
 if(s.kind!=='refs'&&(longest.split(/\s+/).length>35||longest.replace(/[^\u4e00-\u9fff]/g,'').length>85))
  return {role:role(s.kind)[0]+' · 句子结构',diagnosis:'“'+longest.slice(0,22)+'…”包含较多信息。',action:'先找主句，再按前提、观察或解释拆分，保留每一项限定。'};
 return {role:role(s.kind)[0]+' · '+(s.items.length===1?'独立段':i===0?'开篇':i===s.items.length-1?'收束':'展开'),diagnosis:'核查“'+t.slice(0,18)+(t.length>18?'…':'')+'”与本章任务的关系。',action:assignment(s,p,i)};
}
return {fields,types,clinical,templates,roles,role,infer,domain,styles,style,prompt,diagnostic,assignment};
})();
if(typeof module!=='undefined')module.exports=Scholar;
