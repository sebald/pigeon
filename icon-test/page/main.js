const { invoke } = window.__TAURI__.core
const on = (id, f) => document.getElementById(id).addEventListener('click', f)
on('mail', () => invoke('mail', { blocked: false, delay: 4 }))
on('blocked', () => invoke('mail', { blocked: true, delay: 4 }))
on('answer', () => invoke('answer'))
window.__TAURI__.event.listen('waiting', e => { document.getElementById('n').textContent = e.payload })
