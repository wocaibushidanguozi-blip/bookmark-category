const $ = id => document.getElementById(id);
const state = { roots: [], folders: [], bookmarks: [], activeFolder: null, query: '', editing: null, bookmarksImported: false, foldersImported: false, createdFolders: new Set() };
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const host = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };
function notify(message) { const el=$('toast'); el.textContent=message; el.classList.add('show'); clearTimeout(notify.timer); notify.timer=setTimeout(()=>el.classList.remove('show'),2800); }

async function load() {
  if (!globalThis.chrome?.bookmarks) { $('bookmarkList').innerHTML='<p class="notice">请在 Chrome 扩展页面加载 Bookmark Library 后，再点击导入。</p>'; $('emptyFolders').textContent='请先将 Bookmark Library 加载为 Chrome 扩展。'; $('emptyFolders').hidden=false; return; }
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
  const visible=state.bookmarksImported ? state.bookmarks.filter(b=>!query || `${b.title} ${b.url}`.toLocaleLowerCase().includes(query)) : [];
  const shownFolders=state.folders.filter(f=>state.foldersImported||state.createdFolders.has(f.id));
  $('bookmarkCount').textContent=state.bookmarksImported?state.bookmarks.length:0;
  $('visibleCount').textContent=state.bookmarksImported?`${visible.length} 条`:'';
  $('bookmarkList').innerHTML=!state.bookmarksImported?'<p class="notice">点击上方按钮，读取这个 Chrome 浏览器里已有的书签。</p>':visible.length?visible.map(bookmarkRow).join(''):'<p class="notice">没有找到匹配的书签。</p>';
  $('folderGrid').innerHTML=shownFolders.map(folderCard).join('');
  $('emptyFolders').hidden=shownFolders.length>0;
  $('emptyFolders').textContent=state.foldersImported?'还没有分类。点击右上角「新建分类」开始。':'点击「导入已有分类」读取 Chrome 文件夹，或新建一个分类。';
  const active=state.folders.find(f=>f.id===state.activeFolder);
  $('activeSection').hidden=!active;
  $('instruction').textContent=active ? `当前分类：${active.title}。点击左侧书签即可添加。` : '新建分类，或导入 Chrome 中已有的分类。选中一个分类后，点击左边书签即可放入。';
  if(active){
    const items=state.bookmarks.filter(b=>b.parentId===active.id);
    $('activeName').textContent=active.title;
    $('activeCount').textContent=`${items.length} 条书签`;
    $('activeBookmarks').innerHTML=items.length?items.map(b=>`<a href="${esc(b.url)}" target="_blank" rel="noopener noreferrer" class="active-item"><strong>${esc(b.title||host(b.url))}</strong><span>${esc(host(b.url))}</span></a>`).join(''):'<div class="folder-empty">这个分类还是空的。点击左侧书签添加进来。</div>';
  }
}
function bookmarkRow(b) {
  const title=b.title||host(b.url), folder=state.folders.find(f=>f.id===b.parentId);
  return `<div class="bookmark-row ${b.parentId===state.activeFolder?'already-in':''}" data-id="${esc(b.id)}"><button class="bookmark-pick" data-action="pick" data-id="${esc(b.id)}" title="添加到当前分类"><span class="bookmark-initial">${esc((host(b.url)[0]||'•').toUpperCase())}</span><span class="bookmark-copy"><strong>${esc(title)}</strong><small>${esc(host(b.url))}${folder?' · '+esc(folder.title):''}</small></span><span class="row-arrow">${b.parentId===state.activeFolder?'✓':'＋'}</span></button><button class="rename-bookmark" data-action="rename" data-id="${esc(b.id)}" title="重命名书签" aria-label="重命名 ${esc(title)}">✎</button></div>`;
}
function folderCard(f) {
  const count=state.bookmarks.filter(b=>b.parentId===f.id).length;
  return `<button class="folder-card ${f.id===state.activeFolder?'active':''}" data-folder="${esc(f.id)}"><span class="folder-symbol" aria-hidden="true">▱</span><strong>${esc(f.title)}</strong><small>${count} 条书签</small><span class="folder-arrow">→</span></button>`;
}
function showDialog(title,label,value,editing) { state.editing=editing; $('dialogTitle').textContent=title; $('dialogLabel').textContent=label; $('nameInput').value=value; $('dialogError').textContent=''; $('dialog').showModal(); $('nameInput').focus(); $('nameInput').select(); }
$('newFolder').onclick=()=>showDialog('新建分类','分类名称','',{type:'create'});
$('importBookmarks').onclick=async()=>{if(!globalThis.chrome?.bookmarks){notify('请先在 Chrome 扩展页面加载 Bookmark Library');return;}state.bookmarksImported=true;await load();notify('已导入当前 Chrome 的书签');};
$('importFolders').onclick=async()=>{if(!globalThis.chrome?.bookmarks){notify('请先在 Chrome 扩展页面加载 Bookmark Library');return;}state.foldersImported=true;await load();notify('已导入当前 Chrome 的分类');};
$('renameFolder').onclick=()=>{ const f=state.folders.find(x=>x.id===state.activeFolder); if(f)showDialog('重命名分类','分类名称',f.title,{type:'folder',id:f.id}); };
$('searchInput').oninput=e=>{state.query=e.target.value.trim();render();};
$('folderGrid').onclick=e=>{const button=e.target.closest('[data-folder]');if(!button)return;state.activeFolder=button.dataset.folder;render();};
$('bookmarkList').onclick=async e=>{
  const button=e.target.closest('[data-action]');if(!button)return;
  const b=state.bookmarks.find(x=>x.id===button.dataset.id);if(!b)return;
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
      if(!globalThis.chrome?.bookmarks)throw Error('请先在 Chrome 扩展页面加载 Bookmark Library，再创建分类');
      const tree=await chrome.bookmarks.getTree();
      const roots=tree[0]?.children||[];
      const parent=roots.find(r=>r.title==='书签栏'||r.title==='Bookmarks Bar')||roots[0];
      if(!parent)throw Error('无法读取 Chrome 书签，请重新加载扩展');
      const f=await chrome.bookmarks.create({parentId:parent.id,title:name});state.activeFolder=f.id;state.createdFolders.add(f.id);
    } else await chrome.bookmarks.update(edit.id,{title:name});
    $('dialog').close();await load();notify('已保存');
  }catch(error){$('dialogError').textContent=error.message||'保存失败';}
};
$('closeDialog').onclick=()=> $('dialog').close();
$('cancelDialog').onclick=()=> $('dialog').close();
if(globalThis.chrome?.bookmarks)for(const event of ['onCreated','onRemoved','onChanged','onMoved'])chrome.bookmarks[event].addListener(()=>load());
load();
