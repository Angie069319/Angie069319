/* Research Hub - 交互逻辑与 localStorage 持久化 */
(function(){
  'use strict';

  var KEY = 'research-hub-v1';
  var THEME_KEY = 'research-hub-theme';
  var STATUS = [
    {id:'todo',  name:'待办',   color:'var(--todo)'},
    {id:'doing', name:'进行中', color:'var(--doing)'},
    {id:'done',  name:'已完成', color:'var(--done)'}
  ];
  var TYPES = ['论文','代码','数据集','文档','笔记','其他'];
  var PRIORITIES = ['高','中','低'];
  var TYPE_INIT = {'论文':'论','代码':'码','数据集':'数','文档':'文','笔记':'记','其他':'·'};

  var DEMO = {
    profile:{
      name:'你的名字',
      subtitle:'研究与开发工作台 · 记录每一个想法、进展与成果',
      github:'https://github.com/',
      email:''
    },
    tasks:[
      {id:'d1',title:'阅读领域内的核心论文',note:'整理研究脉络与可复现的方法清单',tag:'论文',priority:'高',status:'todo',createdAt:'2026-11-28'},
      {id:'d2',title:'搭建实验环境并跑通 baseline',note:'记录依赖版本与运行参数',tag:'实验',priority:'中',status:'todo',createdAt:'2026-11-28'},
      {id:'d3',title:'实现数据预处理脚本',note:'输出统一格式，补充单元测试',tag:'代码',priority:'高',status:'doing',createdAt:'2026-11-27'},
      {id:'d4',title:'撰写文献综述初稿',note:'按主题分类，标注引用来源',tag:'写作',priority:'中',status:'doing',createdAt:'2026-11-26'},
      {id:'d5',title:'确定选题与研究问题',note:'与导师讨论后确认方向',tag:'规划',priority:'中',status:'done',createdAt:'2026-11-20'}
    ],
    resources:[
      {id:'r1',title:'Attention Is All You Need',type:'论文',url:'https://arxiv.org/abs/1706.03762',note:'Transformer 原始论文，重点关注多头注意力与位置编码部分。',tags:['论文','模型'],createdAt:'2026-11-28'},
      {id:'r2',title:'实验代码仓库',type:'代码',url:'https://github.com/',note:'实验主仓库：训练、评测与可视化脚本。',tags:['代码','实验'],createdAt:'2026-11-27'},
      {id:'r3',title:'公开数据集与字段说明',type:'数据集',url:'',note:'记录数据来源、划分方式与预处理约定，避免每次重查。',tags:['数据集'],createdAt:'2026-11-25'},
      {id:'r4',title:'开题报告 / 周报归档',type:'文档',url:'',note:'存放写作模板与历次汇报的要点。',tags:['文档','汇报'],createdAt:'2026-11-22'}
    ]
  };

  function clone(o){ return JSON.parse(JSON.stringify(o)); }
  function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
  function today(){ var d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
  function fmt(v){ return v ? String(v).slice(0,10) : ''; }
  var ESC_MAP = {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
  function esc(v){ return String(v==null?'':v).replace(/[&<>"']/g,function(c){return ESC_MAP[c];}); }
  function safeUrl(u){
    u = String(u||'').trim();
    if(!u) return '';
    if(/^(https?:\/\/|mailto:)/i.test(u)) return u;
    if(/^[\w.-]+\/[\w./#?=&%-]*$/.test(u)) return 'https://' + u;
    return '';
  }
  function icon(id){ return '<svg class="icon"><use href="#i-'+id+'"/></svg>'; }

  function normalize(p){
    p = p && typeof p === 'object' ? p : {};
    var out = {profile:{},tasks:[],resources:[]};
    var pr = p.profile && typeof p.profile === 'object' ? p.profile : {};
    out.profile = {
      name:String(pr.name||'你的名字'),
      subtitle:String(pr.subtitle||''),
      github:String(pr.github||''),
      email:String(pr.email||'')
    };
    out.tasks = (Array.isArray(p.tasks)?p.tasks:[]).map(function(t){
      return {id:String(t.id||uid()),title:String(t.title||'未命名任务'),note:String(t.note||''),
        tag:String(t.tag||''),priority:(PRIORITIES.indexOf(t.priority)>=0?t.priority:'中'),
        status:(['todo','doing','done'].indexOf(t.status)>=0?t.status:'todo'),createdAt:fmt(t.createdAt)||today()};
    });
    out.resources = (Array.isArray(p.resources)?p.resources:[]).map(function(r){
      return {id:String(r.id||uid()),title:String(r.title||'未命名资料'),
        type:(TYPES.indexOf(r.type)>=0?r.type:'其他'),url:String(r.url||''),note:String(r.note||''),
        tags:Array.isArray(r.tags)?r.tags.map(String).filter(Boolean):[],createdAt:fmt(r.createdAt)||today()};
    });
    return out;
  }

  function load(){
    try{
      var raw = localStorage.getItem(KEY);
      if(raw) return normalize(JSON.parse(raw));
    }catch(e){ /* 数据损坏时回退到示例 */ }
    return clone(DEMO);
  }
  var state = load();
  var ui = {theme: localStorage.getItem(THEME_KEY) || 'dark', q:'', filter:'全部'};
  try{ save(); }catch(e){}
  function save(){ localStorage.setItem(KEY, JSON.stringify(state)); }
  function commit(msg){ try{ save(); }catch(e){ toast('保存失败：浏览器存储空间不足'); } render(); if(msg) toast(msg); }

  var $ = function(id){ return document.getElementById(id); };
  function toast(msg){
    var t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(t._timer); t._timer = setTimeout(function(){ t.classList.remove('show'); }, 2200);
  }

  /* ---------- 弹窗表单 ---------- */
  var submitHandler = null;
  function openForm(cfg){
    var fields = cfg.fields || [];
    var html = '<h3>'+esc(cfg.title)+'</h3><p class="sub">'+esc(cfg.sub||'')+'</p><form id="dataForm">';
    fields.forEach(function(f){
      var v = cfg.values && cfg.values[f.key] != null ? cfg.values[f.key] : (f.def||'');
      html += '<div class="field"><label for="f_'+esc(f.key)+'">'+esc(f.label)+(f.required?' *':'')+'</label>';
      if(f.type === 'textarea'){
        html += '<textarea id="f_'+esc(f.key)+'" name="'+esc(f.key)+'" placeholder="'+esc(f.placeholder||'')+'"'+(f.required?' required':'')+'>'+esc(v)+'</textarea>';
      }else if(f.type === 'select'){
        html += '<select id="f_'+esc(f.key)+'" name="'+esc(f.key)+'">';
        (f.options||[]).forEach(function(o){
          html += '<option value="'+esc(o)+'"'+(String(v)===String(o)?' selected':'')+'>'+esc(o)+'</option>';
        });
        html += '</select>';
      }else{
        html += '<input id="f_'+esc(f.key)+'" name="'+esc(f.key)+'" type="'+(f.type||'text')+'" value="'+esc(v)+'" placeholder="'+esc(f.placeholder||'')+'"'+(f.required?' required':'')+'>';
      }
      if(f.hint) html += '<div class="hint">'+esc(f.hint)+'</div>';
      html += '</div>';
    });
    html += '<div class="modal-actions"><button type="button" class="btn" id="cancelBtn">取消</button>'+
            '<button type="submit" class="btn primary">'+esc(cfg.okText||'保存')+'</button></div></form>';
    $('modal').innerHTML = html;
    $('overlay').classList.add('show');
    submitHandler = cfg.onSubmit;
    $('cancelBtn').addEventListener('click', closeModal);
    $('dataForm').addEventListener('submit', function(e){
      e.preventDefault();
      var data = {};
      fields.forEach(function(f){ data[f.key] = $('f_'+f.key).value.trim(); });
      if(fields.some(function(f){ return f.required && !data[f.key]; })){ toast('请填写必填项'); return; }
      closeModal();
      if(submitHandler) submitHandler(data);
    });
    setTimeout(function(){ var first = $('modal').querySelector('input,textarea,select'); if(first) first.focus(); },60);
  }
  function closeModal(){ $('overlay').classList.remove('show'); submitHandler = null; }
  $('overlay').addEventListener('click', function(e){ if(e.target === $('overlay')) closeModal(); });
  document.addEventListener('keydown', function(e){ if(e.key === 'Escape') closeModal(); });

  /* ---------- 渲染 ---------- */
  function render(){
    renderTheme(); renderHero(); renderBoard(); renderFilters(); renderResources();
  }
  function renderTheme(){
    document.documentElement.setAttribute('data-theme', ui.theme);
    $('themeIcon').innerHTML = '<use href="#i-'+(ui.theme==='dark'?'sun':'moon')+'"/>';
    $('themeText').textContent = ui.theme==='dark' ? '浅色' : '深色';
  }
  function renderHero(){
    var p = state.profile;
    $('heroName').textContent = p.name;
    $('heroSubtitle').textContent = p.subtitle || '点击右上角「编辑资料」填写你的简介';
    var initial = (p.name||'R').trim().charAt(0).toUpperCase();
    $('avatar').textContent = initial || 'R';
    var links = '';
    var gh = safeUrl(p.github);
    if(gh) links += '<a href="'+esc(gh)+'" target="_blank" rel="noopener noreferrer">'+icon('link')+'GitHub</a>';
    if(p.email) links += '<a href="mailto:'+esc(p.email)+'">'+icon('link')+esc(p.email)+'</a>';
    if(!links) links = '<a href="#" id="editHint">'+icon('edit')+'完善个人资料与链接</a>';
    $('heroLinks').innerHTML = links;
    if($('editHint')) $('editHint').addEventListener('click', function(e){ e.preventDefault(); editProfile(); });

    var a = state.tasks.filter(function(t){return t.status==='todo';}).length;
    var b = state.tasks.filter(function(t){return t.status==='doing';}).length;
    var c = state.tasks.filter(function(t){return t.status==='done';}).length;
    var total = state.tasks.length;
    $('stats').innerHTML =
      stat(total,'全部任务') + stat(b,'进行中') + stat(c,'已完成') + stat(state.resources.length,'资料条目');
    var pct = total ? Math.round(c/total*100) : 0;
    $('progressBar').style.width = pct+'%';
    $('progressText').textContent = pct+'% · '+c+' / '+total+' 项完成';
  }
  function stat(n,label){ return '<div class="stat"><b>'+n+'</b><span>'+label+'</span></div>'; }

  function priorityClass(p){ return p==='高'?'high':(p==='低'?'low':'mid'); }
  function taskCard(t,idx){
    var meta = '<span class="pill '+priorityClass(t.priority)+'">'+esc(t.priority)+'优先</span>';
    if(t.tag) meta += '<span class="pill">'+esc(t.tag)+'</span>';
    meta += '<span class="card-date">'+esc(fmt(t.createdAt))+'</span>';
    var acts = '<div class="card-actions">';
    if(idx>0) acts += '<button class="icon-btn" data-act="move" data-step="-1" data-id="'+esc(t.id)+'" title="移到上一状态">'+icon('left')+'</button>';
    if(idx<STATUS.length-1) acts += '<button class="icon-btn" data-act="move" data-step="1" data-id="'+esc(t.id)+'" title="移到下一状态">'+icon('right')+'</button>';
    acts += '<span class="spacer"></span>'+
      '<button class="icon-btn" data-act="edit-task" data-id="'+esc(t.id)+'" title="编辑">'+icon('edit')+'</button>'+
      '<button class="icon-btn" data-act="del-task" data-id="'+esc(t.id)+'" title="删除">'+icon('trash')+'</button></div>';
    return '<article class="card'+(t.status==='done'?' done':'')+'" draggable="true" data-id="'+esc(t.id)+'">'+
      '<div class="card-title">'+esc(t.title)+'</div>'+
      (t.note?'<p class="card-note">'+esc(t.note)+'</p>':'')+
      '<div class="card-meta">'+meta+'</div>'+acts+'</article>';
  }
  function renderBoard(){
    $('board').innerHTML = STATUS.map(function(s,idx){
      var list = state.tasks.filter(function(t){return t.status===s.id;});
      var cards = list.length ? list.map(function(t){return taskCard(t,idx);}).join('')
        : '<div class="empty">暂无任务<br>点击下方按钮添加，或把卡片拖到这里</div>';
      return '<section class="column" data-status="'+s.id+'">'+
        '<div class="col-head"><span class="dot" style="background:'+s.color+'"></span>'+
        '<h3>'+s.name+'</h3><span class="count">'+list.length+'</span></div>'+
        '<div class="cards">'+cards+'</div>'+
        '<button class="add-card" data-add="'+s.id+'">'+icon('plus')+'添加任务</button></section>';
    }).join('');
  }

  function renderFilters(){
    var all = ['全部'].concat(TYPES);
    $('filters').innerHTML = all.map(function(t){
      return '<button class="chip'+(ui.filter===t?' active':'')+'" data-type="'+esc(t)+'">'+esc(t)+'</button>';
    }).join('');
  }
  function renderResources(){
    var q = ui.q.toLowerCase();
    var list = state.resources.filter(function(r){
      if(ui.filter!=='全部' && r.type!==ui.filter) return false;
      if(!q) return true;
      var hay = [r.title,r.note,r.type].concat(r.tags).join(' ').toLowerCase();
      return hay.indexOf(q)>=0;
    });
    if(!list.length){
      $('resGrid').innerHTML = '<div class="empty" style="grid-column:1/-1;padding:44px 16px">'+
        (state.resources.length ? '没有匹配的资料，试试更换关键词或筛选条件' : '资料库还是空的，点击「添加资料」收录论文、代码与文档')+'</div>';
      return;
    }
    $('resGrid').innerHTML = list.map(function(r){
      var url = safeUrl(r.url);
      var tags = r.tags.map(function(t){return '<span class="tag">'+esc(t)+'</span>';}).join('');
      return '<article class="res">'+
        '<div class="res-top"><span class="type-badge">'+esc(TYPE_INIT[r.type]||'·')+'</span>'+
        '<span class="type-name">'+esc(r.type)+'</span></div>'+
        '<h4>'+esc(r.title)+'</h4>'+
        (r.note?'<p class="res-note">'+esc(r.note)+'</p>':'<p class="res-note"></p>')+
        (tags?'<div class="tags">'+tags+'</div>':'')+
        '<div class="res-foot"><span class="date">'+esc(fmt(r.createdAt))+'</span>'+
        (url?'<a class="link-btn" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+icon('link')+'打开</a>':'')+
        '<button class="icon-btn" data-act="edit-res" data-id="'+esc(r.id)+'" title="编辑">'+icon('edit')+'</button>'+
        '<button class="icon-btn" data-act="del-res" data-id="'+esc(r.id)+'" title="删除">'+icon('trash')+'</button>'+
        '</div></article>';
    }).join('');
  }

  /* ---------- 任务表单 ---------- */
  function statusName(id){
    var s = STATUS.filter(function(x){return x.id===id;})[0] || STATUS[0];
    return s.name;
  }
  function nameToStatus(n){
    for(var i=0;i<STATUS.length;i++){ if(STATUS[i].name===n) return STATUS[i].id; }
    return 'todo';
  }
  function taskForm(title, values, status, onSubmit){
    var formValues = values ? {
      title:values.title, note:values.note, tag:values.tag,
      priority:values.priority, status:statusName(values.status)
    } : null;
    openForm({
      title:title, sub:'填写任务信息，带 * 为必填项', okText:'保存任务',
      values:formValues, onSubmit:function(d){
        onSubmit({
          title:d.title, note:d.note, tag:d.tag, priority:d.priority,
          status:nameToStatus(d.status), createdAt:(values&&values.createdAt)||today()
        });
      },
      fields:[
        {key:'title',label:'任务标题',required:true,placeholder:'例如：完成实验复现'},
        {key:'note',label:'备注 / 说明',type:'textarea',placeholder:'记录细节、交付标准或注意事项'},
        {key:'tag',label:'分类标签',placeholder:'例如：论文 / 代码 / 写作'},
        {key:'priority',label:'优先级',type:'select',options:PRIORITIES,def:values?values.priority:'中'},
        {key:'status',label:'所在板块',type:'select',options:STATUS.map(function(s){return s.name;}),
          def:statusName(values?values.status:status)}
      ]
    });
  }
  function addTask(status){
    taskForm('新建任务', null, status, function(d){
      state.tasks.unshift(Object.assign({id:uid()},d));
      commit('任务已添加');
    });
  }
  function editTask(t){
    taskForm('编辑任务', t, t.status, function(d){
      for(var k in d){ t[k] = d[k]; }
      commit('任务已更新');
    });
  }

  /* ---------- 资料表单 ---------- */
  function resForm(title, values, onSubmit){
    var formValues = values ? {
      title:values.title, type:values.type, url:values.url, note:values.note,
      tags:values.tags.join(', ')
    } : null;
    openForm({
      title:title, sub:'把论文、代码仓库、数据集等链接与说明集中收录', okText:'保存资料',
      values:formValues, onSubmit:function(d){
        onSubmit({
          title:d.title, type:d.type, url:d.url, note:d.note,
          tags:d.tags.split(/[,，、\s]+/).filter(Boolean).slice(0,8),
          createdAt:(values&&values.createdAt)||today()
        });
      },
      fields:[
        {key:'title',label:'资料标题',required:true,placeholder:'例如：Attention Is All You Need'},
        {key:'type',label:'资料类型',type:'select',options:TYPES,def:values?values.type:'论文'},
        {key:'url',label:'链接',type:'text',placeholder:'https://…',hint:'填写论文地址、GitHub 仓库或文档链接；可留空'},
        {key:'note',label:'说明 / 摘要',type:'textarea',placeholder:'记录用途、重点章节或版本信息'},
        {key:'tags',label:'标签',placeholder:'用逗号分隔，例如：论文, 模型, 待读',
          def:formValues?formValues.tags:'',hint:'最多保留 8 个标签'}
      ]
    });
  }
  function addRes(){ resForm('添加资料', null, function(d){ state.resources.unshift(Object.assign({id:uid()},d)); commit('资料已收录'); }); }
  function editRes(r){ resForm('编辑资料', r, function(d){ for(var k in d){ r[k]=d[k]; } commit('资料已更新'); }); }

  function editProfile(){
    openForm({
      title:'编辑个人资料', sub:'这些信息会显示在页面顶部', values:state.profile, okText:'保存资料',
      onSubmit:function(d){ state.profile = {name:d.name||'你的名字',subtitle:d.subtitle,github:d.github,email:d.email}; commit('资料已更新'); },
      fields:[
        {key:'name',label:'名字 / 站点署名',required:true,placeholder:'你的名字'},
        {key:'subtitle',label:'一句话简介',placeholder:'例如：计算机方向研究生 · 关注模型与系统'},
        {key:'github',label:'GitHub 主页',placeholder:'https://github.com/yourname'},
        {key:'email',label:'邮箱',placeholder:'name@example.com',hint:'用于生成页面上的联系链接'}
      ]
    });
  }

  /* ---------- 事件绑定 ---------- */
  $('board').addEventListener('click', function(e){
    var add = e.target.closest('[data-add]');
    if(add){ addTask(add.getAttribute('data-add')); return; }
    var btn = e.target.closest('[data-act]');
    if(!btn) return;
    var act = btn.getAttribute('data-act'), id = btn.getAttribute('data-id');
    var t = state.tasks.filter(function(x){return x.id===id;})[0];
    if(act === 'edit-task'){ if(t) editTask(t); return; }
    if(act === 'del-task'){
      if(t && confirm('确定删除任务「'+t.title+'」？')){ state.tasks = state.tasks.filter(function(x){return x.id!==id;}); commit('任务已删除'); }
      return;
    }
    if(act === 'move' && t){
      var i = STATUS.map(function(s){return s.id;}).indexOf(t.status) + Number(btn.getAttribute('data-step'));
      if(i>=0 && i<STATUS.length){ t.status = STATUS[i].id; commit('已移至「'+STATUS[i].name+'」'); }
    }
  });
  // 拖拽
  $('board').addEventListener('dragstart', function(e){
    var card = e.target.closest('.card');
    if(!card) return;
    e.dataTransfer.setData('text/plain', card.getAttribute('data-id'));
    e.dataTransfer.effectAllowed = 'move';
    card.classList.add('dragging');
  });
  $('board').addEventListener('dragend', function(e){
    var card = e.target.closest('.card'); if(card) card.classList.remove('dragging');
    Array.prototype.forEach.call(document.querySelectorAll('.column'),function(c){c.classList.remove('drag-over');});
  });
  $('board').addEventListener('dragover', function(e){
    var col = e.target.closest('.column'); if(!col) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'move';
    Array.prototype.forEach.call(document.querySelectorAll('.column'),function(c){c.classList.toggle('drag-over',c===col);});
  });
  $('board').addEventListener('drop', function(e){
    var col = e.target.closest('.column'); if(!col) return;
    e.preventDefault();
    var id = e.dataTransfer.getData('text/plain');
    var t = state.tasks.filter(function(x){return x.id===id;})[0];
    var st = col.getAttribute('data-status');
    if(t && t.status!==st){
      t.status = st;
      commit('已移至「'+STATUS.filter(function(s){return s.id===st;})[0].name+'」');
    }
    Array.prototype.forEach.call(document.querySelectorAll('.column'),function(c){c.classList.remove('drag-over');});
  });

  $('resGrid').addEventListener('click', function(e){
    var btn = e.target.closest('[data-act]'); if(!btn) return;
    var id = btn.getAttribute('data-id'), act = btn.getAttribute('data-act');
    var r = state.resources.filter(function(x){return x.id===id;})[0];
    if(!r) return;
    if(act==='edit-res') editRes(r);
    if(act==='del-res' && confirm('确定删除资料「'+r.title+'」？')){
      state.resources = state.resources.filter(function(x){return x.id!==id;});
      commit('资料已删除');
    }
  });
  $('filters').addEventListener('click', function(e){
    var c = e.target.closest('[data-type]'); if(!c) return;
    ui.filter = c.getAttribute('data-type'); renderFilters(); renderResources();
  });
  $('searchInput').addEventListener('input', function(e){ ui.q = e.target.value; renderResources(); });

  $('addTaskBtn').addEventListener('click', function(){ addTask('todo'); });
  $('addResBtn').addEventListener('click', addRes);
  $('profileBtn').addEventListener('click', editProfile);
  $('themeBtn').addEventListener('click', function(){
    ui.theme = ui.theme==='dark'?'light':'dark';
    try{ localStorage.setItem(THEME_KEY,ui.theme); }catch(e){}
    renderTheme();
  });
  $('exportBtn').addEventListener('click', function(){
    var blob = new Blob([JSON.stringify(state,null,2)],{type:'application/json'});
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'research-hub-backup-'+today()+'.json';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function(){ URL.revokeObjectURL(a.href); },1000);
    toast('已导出备份文件');
  });
  $('importBtn').addEventListener('click', function(){ $('fileInput').click(); });
  $('fileInput').addEventListener('change', async function(e){
    var f = e.target.files && e.target.files[0]; if(!f) return;
    try{
      var data = JSON.parse(await f.text());
      if(!data || (!Array.isArray(data.tasks) && !Array.isArray(data.resources))) throw new Error('格式不符');
      if(!confirm('导入将覆盖当前页面上的全部任务和资料，确定继续？')) return;
      state = normalize(data); commit('导入成功');
    }catch(err){ toast('导入失败：请检查 JSON 文件格式'); }
    e.target.value = '';
  });
  $('resetBtn').addEventListener('click', function(){
    if(confirm('恢复示例数据会覆盖当前全部内容，确定继续？')){ state = clone(DEMO); commit('已恢复示例数据'); }
  });
  $('clearBtn').addEventListener('click', function(){
    if(confirm('将清空所有任务与资料（个人资料保留），此操作不可撤销，确定继续？')){
      state.tasks = []; state.resources = []; commit('已清空全部数据');
    }
  });

  render();
})();
