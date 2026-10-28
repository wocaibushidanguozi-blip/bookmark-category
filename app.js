const $ = id => document.getElementById(id);
const state = { roots: [], folders: [], bookmarks: [], activeFolder: null, libraryCollapsed: localStorage.getItem('bookmarkCategory.libraryCollapsed') === 'true', sortOrder: 'newest', query: '', editing: null, movingBookmark: null, deletingBookmark: null, expandedDetails: new Set() };
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const host = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };
const trashIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v6m4-6v6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const pixelAvatarRows = [
  ['00011000','00111100','01111110','11111100','11111000','11111100','01111110','00111100'],
  ['00111100','01111110','11011011','11111111','11111111','11111111','10101010','01010101'],
  ['10100101','11100111','01111110','11111111','11111111','01111110','00111100','00100100'],
  ['00011000','00111100','01111110','11111111','11011011','11111111','01100110','01000010'],
  ['00100100','01111110','11111111','11011011','11111111','01111110','00111100','01000010'],
  ['00011000','00111100','01111110','11111111','11111111','01111110','00111100','00011000'],
  ['00111100','01111110','11011011','11111111','11111111','01111110','00100100','01000010'],
  ['00100100','01111110','11111111','11011011','11111111','01111110','01011010','00100100'],
  ['00100100','11111111','01111110','11111111','11111111','01111110','00111100','01000010']
];
const pixelArrow = (direction='right') => {
  const paths = {right:'M1 3h4V1l3 3-3 3V5H1z',left:'M7 3H3V1L0 4l3 3V5h4z',down:'M3 1v4H1l3 3 3-3H5V1z'};
  return `<svg class="pixel-icon" viewBox="0 0 8 8" aria-hidden="true"><path d="${paths[direction]||paths.right}" fill="currentColor" shape-rendering="crispEdges"/></svg>`;
};
function pixelAvatar(index) {
  const rows=pixelAvatarRows[index%pixelAvatarRows.length];
  const pixels=rows.flatMap((row,y)=>[...row].map((cell,x)=>cell==='1'?`<rect x="${x}" y="${y}" width="1" height="1"/>`:'' )).join('');
  const eyes=index%pixelAvatarRows.length===0?'<rect x="4" y="2" width="1" height="1" fill="#17131f"/>':'<rect x="2" y="3" width="1" height="1" fill="#17131f"/><rect x="5" y="3" width="1" height="1" fill="#17131f"/>';
  return `<svg class="bookmark-avatar" viewBox="0 0 8 8" aria-hidden="true"><g fill="#c9a9ff">${pixels}</g>${eyes}</svg>`;
}
function notify(message) { const el=$('toast'); el.textContent=message; el.classList.add('show'); clearTimeout(notify.timer); notify.timer=setTimeout(()=>el.classList.remove('show'),2800); }

async function load() {
  if (!globalThis.chrome?.bookmarks) { $('bookmarkList').innerHTML='<p class="notice">请在 Chrome 扩展页面加载 Bookmark Category。</p>'; $('emptyFolders').textContent='请先将 Bookmark Category 加载为 Chrome 扩展。'; $('emptyFolders').hidden=false; return; }
  try {
    state.roots=(await chrome.bookmarks.getTree())[0]?.children || [];
    state.folders=[]; state.bookmarks=[];
    function walk(node, path=[]) {
      if (node.url) { state.bookmarks.push({...node, path}); return; }
      if (node.parentId !== '0') state.folders.push({...node, path});
      for (const child of node.children || []) walk(child, node.parentId === '0' ? [] : [...path,node.title]);
    }
    for (const root of state.roots) walk(root);
    if (state.activeFolder && !state.folders.some(f=>f.id===state.activeFolder)) state.activeFolder=null;
    render();
  } catch(error) { notify('读取书签失败：'+error.message); }
}
function render() {
  const query=state.query.toLocaleLowerCase();
  document.querySelector('.app').classList.toggle('library-collapsed',state.libraryCollapsed);
  $('toggleLibrary').innerHTML=pixelArrow(state.libraryCollapsed?'right':'left');
  $('toggleLibrary').setAttribute('aria-label',state.libraryCollapsed?'展开我的书签':'收起我的书签');
  $('toggleLibrary').setAttribute('title',state.libraryCollapsed?'展开我的书签':'收起我的书签');
  $('toggleLibrary').setAttribute('aria-expanded',String(!state.libraryCollapsed));
  const pending=state.bookmarks.filter(b=>state.roots.some(r=>r.id===b.parentId));
  const visible=pending.filter(b=>!query || `${b.title} ${b.url}`.toLocaleLowerCase().includes(query));
  const avatarIndexById=new Map(pending.map((b,index)=>[b.id,index%pixelAvatarRows.length]));
  const shownFolders=state.folders.filter(f=>!query || f.title.toLocaleLowerCase().includes(query) || state.bookmarks.some(b=>b.parentId===f.id && `${b.title} ${b.url}`.toLocaleLowerCase().includes(query)));
  $('bookmarkCount').textContent=pending.length;
  $('visibleCount').textContent=`${visible.length} 条待整理`;
  $('bookmarkList').innerHTML=visible.length?visible.map(b=>bookmarkRow(b,avatarIndexById.get(b.id)||0)).join(''):'<p class="notice">这里已经整理完了，或没有匹配的书签。</p>';
  $('folderGrid').innerHTML=shownFolders.map(folderCard).join('');
  $('emptyFolders').hidden=shownFolders.length>0;
  $('emptyFolders').textContent=state.folders.length?'没有匹配的分类或书签。':'还没有分类。点击右上角「新建分类」开始。';
  const active=state.folders.find(f=>f.id===state.activeFolder);
  $('activeSection').hidden=!active;
  if(active){
    const allItems=state.bookmarks.filter(b=>b.parentId===active.id);
    const newestFirst=[...allItems].sort((a,b)=>(Number(b.dateAdded)||0)-(Number(a.dateAdded)||0));
    const rankById=new Map(newestFirst.map((b,index)=>[b.id,index]));
    const yellowEnd=5+Math.ceil(Math.max(0,allItems.length-5)/2);
    const folderMatches=active.title.toLocaleLowerCase().includes(query);
    const items=allItems.filter(b=>!query || folderMatches || `${b.title} ${b.url}`.toLocaleLowerCase().includes(query)).sort((a,b)=>{
      const aTime=Number(a.dateAdded)||0, bTime=Number(b.dateAdded)||0;
      if(!aTime)return bTime?1:0;
      if(!bTime)return -1;
      return state.sortOrder==='newest'?bTime-aTime:aTime-bTime;
    });
    $('activeName').textContent=active.title;
    $('activeCount').textContent=query?`${items.length} / ${allItems.length} 条书签`:`${allItems.length} 条书签`;
    $('sortByTime').textContent=state.sortOrder==='newest'?'时间：新 → 旧':'时间：旧 → 新';
    $('sortByTime').setAttribute('aria-label',`按收藏时间排序，当前${state.sortOrder==='newest'?'最新':'最早'}在前，点击切换`);
    $('activeBookmarks').innerHTML=items.length?items.map(b=>{
      const rank=rankById.get(b.id);
      return activeBookmarkCard(b,rank<5?'fresh':rank<yellowEnd?'middle':'old');
    }).join(''):'<div class="folder-empty">'+(query?'没有匹配的书签。':'这个分类还是空的。点击左侧书签添加进来。')+'</div>';
  }
}
function activeBookmarkCard(b,tier) {
  const title=b.title||host(b.url);
  const savedAt=b.dateAdded?new Date(b.dateAdded):null;
  const validDate=savedAt&&!Number.isNaN(savedAt.getTime());
  const dateText=validDate?new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'long',day:'numeric'}).format(savedAt):'未知时间';
  return `<article class="active-item tier-${tier}">
    <div class="active-card-top"><time class="active-date"${validDate?` datetime="${savedAt.toISOString()}"`:''}>${esc(dateText)}</time></div>
    <div class="active-card-body"><button type="button" class="active-icon" data-rename-id="${esc(b.id)}" title="重命名书签" aria-label="重命名 ${esc(title)}">✎</button><a class="active-info active-content-link" href="${esc(b.url)}" target="_blank" rel="noopener noreferrer" aria-label="打开 ${esc(title)}"><strong>${esc(title)}</strong><span class="active-domain">${esc(host(b.url))}</span></a></div>
    <div class="active-actions"><button type="button" class="move-category" data-move-id="${esc(b.id)}">移到其他分类 ↗</button><span class="card-icon-actions"><button type="button" class="icon-action" data-uncategorize="${esc(b.id)}" title="取消分类" aria-label="取消分类 ${esc(title)}">↩</button><button type="button" class="icon-action" data-delete-id="${esc(b.id)}" title="删除书签" aria-label="删除书签 ${esc(title)}">${trashIcon}</button></span></div>
  </article>`;
}
function bookmarkRow(b,avatarIndex=0) {
  const title=b.title||host(b.url);
  const expanded=state.expandedDetails.has(b.id);
  return `<div class="bookmark-row" data-id="${esc(b.id)}"><button class="bookmark-pick" data-action="pick" data-id="${esc(b.id)}" title="添加到当前分类">${pixelAvatar(avatarIndex)}<span class="bookmark-copy"><strong>${esc(title)}</strong><small>${esc(host(b.url))}</small></span><span class="row-arrow" aria-hidden="true">＋</span></button><button class="rename-bookmark" data-action="rename" data-id="${esc(b.id)}" title="重命名书签" aria-label="重命名 ${esc(title)}">✎</button><button class="details-button" data-action="details" data-id="${esc(b.id)}" aria-expanded="${expanded}" aria-label="查看 ${esc(title)} 的详情">详情</button>${expanded?`<div class="bookmark-details"><div><span>书签名称</span><strong>${esc(title)}</strong></div><div><span>完整网址</span><p>${esc(b.url)}</p></div><div><span>收藏时间</span><p>${b.dateAdded?esc(new Date(b.dateAdded).toLocaleDateString('zh-CN')):'未知'}</p></div><div class="bookmark-detail-actions"><a href="${esc(b.url)}" target="_blank" rel="noopener noreferrer">打开网页 ↗</a><button type="button" data-action="delete" data-id="${esc(b.id)}" title="删除书签" aria-label="删除书签 ${esc(title)}">${trashIcon}</button></div></div>`:''}</div>`;
}
function folderCard(f) {
  const count=state.bookmarks.filter(b=>b.parentId===f.id).length;
  return `<button class="folder-card ${f.id===state.activeFolder?'active':''}" data-folder="${esc(f.id)}" aria-expanded="${f.id===state.activeFolder}"><span class="folder-symbol" aria-hidden="true"><svg class="pixel-icon" viewBox="0 0 8 8"><path d="M0 2h2V1h2v1h4v5H0z" fill="currentColor" shape-rendering="crispEdges"/></svg></span><strong>${esc(f.title)}</strong><small>${count} 条书签</small><span class="folder-arrow">${pixelArrow(f.id===state.activeFolder?'down':'right')}</span></button>`;
}
function showDialog(title,label,value,editing) { state.editing=editing; $('dialogTitle').textContent=title; $('dialogLabel').textContent=label; $('nameInput').value=value; $('dialogError').textContent=''; $('dialog').showModal(); $('nameInput').focus(); $('nameInput').select(); }
function showDeleteDialog(b) { state.deletingBookmark=b.id; $('deleteBookmarkName').textContent=b.title||host(b.url); $('deleteError').textContent=''; $('deleteDialog').showModal(); }
$('newFolder').onclick=()=>showDialog('新建分类','分类名称','',{type:'create'});
$('importBookmarks').onclick=async()=>{await load();notify('已同步 Chrome 书签');};
$('importFolders').onclick=async()=>{await load();notify('已同步 Chrome 分类');};
$('renameFolder').onclick=()=>{ const f=state.folders.find(x=>x.id===state.activeFolder); if(f)showDialog('重命名分类','分类名称',f.title,{type:'folder',id:f.id}); };
$('sortByTime').onclick=()=>{state.sortOrder=state.sortOrder==='newest'?'oldest':'newest';render();};
$('toggleLibrary').onclick=()=>{state.libraryCollapsed=!state.libraryCollapsed;localStorage.setItem('bookmarkCategory.libraryCollapsed',String(state.libraryCollapsed));render();};
$('searchInput').oninput=e=>{state.query=e.target.value.trim();render();};
$('folderGrid').onclick=e=>{const button=e.target.closest('[data-folder]');if(!button)return;state.activeFolder=state.activeFolder===button.dataset.folder?null:button.dataset.folder;render();};
$('activeBookmarks').onclick=async e=>{
  const renameButton=e.target.closest('[data-rename-id]');
  if(renameButton){const b=state.bookmarks.find(x=>x.id===renameButton.dataset.renameId);if(b)showDialog('重命名书签','书签名称',b.title,{type:'bookmark',id:b.id});return;}
  const deleteButton=e.target.closest('[data-delete-id]');
  if(deleteButton){const b=state.bookmarks.find(x=>x.id===deleteButton.dataset.deleteId);if(b)showDeleteDialog(b);return;}
  const moveButton=e.target.closest('[data-move-id]');
  if(moveButton){
    const b=state.bookmarks.find(x=>x.id===moveButton.dataset.moveId);
    if(!b)return;
    const targets=state.folders.filter(f=>f.id!==b.parentId);
    if(!targets.length){notify('请先新建另一个分类');return;}
    state.movingBookmark=b.id;
    $('moveBookmarkName').textContent=b.title||host(b.url);
    $('targetFolder').innerHTML=targets.map(f=>`<option value="${esc(f.id)}">${esc([...f.path,f.title].join(' / '))}</option>`).join('');
    $('moveError').textContent='';$('moveDialog').showModal();return;
  }
  const button=e.target.closest('[data-uncategorize]');if(!button)return;
  const root=state.roots.find(r=>r.title==='书签栏'||r.title==='Bookmarks Bar')||state.roots[0];
  if(!root){notify('找不到 Chrome 书签栏');return;}
  try{await chrome.bookmarks.move(button.dataset.uncategorize,{parentId:root.id});await load();notify('已取消分类，书签回到左侧');}
  catch(error){notify('取消分类失败：'+error.message);}
};
$('moveForm').onsubmit=async e=>{
  e.preventDefault();
  const id=state.movingBookmark, parentId=$('targetFolder').value;
  if(!id||!parentId)return;
  try{await chrome.bookmarks.move(id,{parentId});$('moveDialog').close();state.movingBookmark=null;await load();notify('已移到其他分类');}
  catch(error){$('moveError').textContent=error.message||'移动失败';}
};
$('closeMoveDialog').onclick=()=> $('moveDialog').close();
$('cancelMoveDialog').onclick=()=> $('moveDialog').close();
$('deleteForm').onsubmit=async e=>{
  e.preventDefault();const id=state.deletingBookmark;if(!id)return;
  try{await chrome.bookmarks.remove(id);state.expandedDetails.delete(id);state.deletingBookmark=null;$('deleteDialog').close();await load();notify('书签已删除');}
  catch(error){$('deleteError').textContent=error.message||'删除失败';}
};
$('closeDeleteDialog').onclick=()=> $('deleteDialog').close();
$('cancelDeleteDialog').onclick=()=> $('deleteDialog').close();
$('bookmarkList').onclick=async e=>{
  const button=e.target.closest('[data-action]');if(!button)return;
  const b=state.bookmarks.find(x=>x.id===button.dataset.id);if(!b)return;
  if(button.dataset.action==='details'){state.expandedDetails.has(b.id)?state.expandedDetails.delete(b.id):state.expandedDetails.add(b.id);render();return;}
  if(button.dataset.action==='delete'){showDeleteDialog(b);return;}
  if(button.dataset.action==='rename'){showDialog('重命名书签','书签名称',b.title,{type:'bookmark',id:b.id});return;}
  if(!state.activeFolder){notify('请先在右边打开一个分类');return;}
  if(b.parentId===state.activeFolder){notify('这条书签已经在当前分类');return;}
  try {await chrome.bookmarks.move(b.id,{parentId:state.activeFolder});await load();notify('已添加到当前分类');}
  catch(error){notify('添加失败：'+error.message);}
};
$('dialogForm').onsubmit=async e=>{
  e.preventDefault();const name=$('nameInput').value.trim();if(!name){$('dialogError').textContent='请输入名称';return;}
  try{
    const edit=state.editing;
    if(edit.type==='create'){
      if(!globalThis.chrome?.bookmarks)throw Error('请先在 Chrome 扩展页面加载 Bookmark Category，再创建分类');
      const tree=await chrome.bookmarks.getTree();
      const roots=tree[0]?.children||[];
      const parent=roots.find(r=>r.title==='书签栏'||r.title==='Bookmarks Bar')||roots[0];
      if(!parent)throw Error('无法读取 Chrome 书签，请重新加载扩展');
      const f=await chrome.bookmarks.create({parentId:parent.id,title:name});state.activeFolder=f.id;
    } else await chrome.bookmarks.update(edit.id,{title:name});
    $('dialog').close();await load();notify('已保存');
  }catch(error){$('dialogError').textContent=error.message||'保存失败';}
};
$('closeDialog').onclick=()=> $('dialog').close();
$('cancelDialog').onclick=()=> $('dialog').close();
if(globalThis.chrome?.bookmarks)for(const event of ['onCreated','onRemoved','onChanged','onMoved'])chrome.bookmarks[event].addListener(()=>load());
load();
