// Loaded after guide.js so the original click handler reveals the new article first.
(() => {
  const heading = () => document.querySelector('#steps > article:not([hidden]) > h2')
  let current = heading()

  function focusChangedStep() {
    const next = heading()
    if (!next || next === current) return
    current = next
    next.tabIndex = -1
    next.focus()
  }

  for (const id of ['back', 'next', 'reset']) {
    document.getElementById(id).addEventListener('click', focusChangedStep)
  }
})()
