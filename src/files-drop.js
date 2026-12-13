// Only the official, single-device upload screen. No HTTP requests or credentials here.
(() => {
  if (window.top !== window || location.origin !== 'https://cloud.seaphone.net') return;
  let busy = false;
  const target = () => {
    if (location.pathname !== '/upload') return null;
    const key = new URL(location.href).searchParams.get('key');
    if (!key || !/^mobileSn_[0-9]+_[a-z0-9]+$/.test(key)) return null;
    try {const a = JSON.parse(sessionStorage.getItem(key)); return Array.isArray(a) && a.length===1 && typeof a[0]==='string' && a[0] ? a[0] : null;} catch {return null;}
  };
  const filename = row => row.querySelector('.name')?.textContent.trim();
  const visible = el => el && el.getClientRects().length>0;
  const hasFiles = e => Array.from(e.dataTransfer?.types || []).includes('Files');
  document.addEventListener('dragover', e => {if(hasFiles(e)){e.preventDefault(); e.dataTransfer.dropEffect=target()?'copy':'none';}},true);
  document.addEventListener('drop', async e => {
    if (!hasFiles(e)) return; e.preventDefault(); e.stopImmediatePropagation();
    if (busy) return;
    const root=document.querySelector('.upload-page-wrap'), sn=target();
    if (!sn || !visible(root)) {alert('Buka File Upload dari satu perangkat SeaPhone dulu. Tidak ada file dikirim.');return;}
    const files=Array.from(e.dataTransfer.files);
    if(files.length!==1){alert('Jatuhkan satu file per transfer.');return;}
    const file=files[0], tabs=Array.from(root.querySelectorAll('.head-box .tab-item'));
    const tab=tabs.find(b=>/^(files?|berkas|file saya|文件|檔案)$/i.test(b.textContent.trim()));
    const input=root.querySelector('input[type=file]');
    if(!visible(tab)||tabs.length!==2||!input){alert('Mode Files tidak dikenali. Gunakan pemilih file resmi.');return;}
    busy=true;
    const wait=()=>new Promise(ok=>setTimeout(ok,60));
    try {
      tab.click(); await wait();
      const valid=()=>target()===sn && root.isConnected && visible(tab) && tab.classList.contains('active');
      const rows=()=>Array.from(root.querySelectorAll('.file-list-box .file-item'));
      if(!valid()||rows().some(r=>filename(r)===file.name)){alert('Mode Files belum aktif atau nama sudah ada. Tidak dikirim.');return;}
      const dt=new DataTransfer(); dt.items.add(file); input.files=dt.files; input.dispatchEvent(new Event('change',{bubbles:true}));
      // Only start the new item, never click retry/cancel on an existing upload.
      for(let i=0;i<15;i++){await wait(); if(!valid())return;const found=rows().filter(r=>filename(r)===file.name);if(found.length!==1)continue;
        const action=found[0].querySelector('.status-icon'); if(visible(action)&&!root.querySelector('.btn-box button:disabled')){action.click();return;}break;}
      alert('Belum bisa memastikan transfer dimulai. Periksa daftar Files dan gunakan tombol unggah resmi bila perlu.');
    } catch {alert('Drop tidak dapat diproses. Periksa status di tab Files sebelum mencoba lagi.');}finally{busy=false;}
  },true);
})();
