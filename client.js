window.__ModuleLoader__.load({
  id: 'dsh-continue-doings',
  factory(require) {
    const React = require('react')
    const { Fragment, createElement: h, useEffect, useSyncExternalStore } = React

    const API = '/open-items/api'
    const NS = 'open-items'
    const POLL_MS = 2500
    const EMPTY_SESSION = Object.freeze({ openItems: [], inProgress: false })
    const KIND_KEYS = ['decision', 'action', 'waiting']

    const DICTIONARIES = {
      zh: {
        'mark.aria': 'Continue-doings：{count} 件待你处理',
        'hover.title': '等你处理',
        'auto.title': '最新回答的下一步',
        'auto.badge': '自动',
        'hover.more': '另有 {count} 件',
        'kind.decision': '要你决定',
        'kind.action': '要你处理',
        'kind.waiting': '等外部结果',
        'hover.complete': '完成',
        'hover.cancel': '取消事项',
        'hover.completeAria': '完成事项：{summary}',
        'hover.cancelAria': '取消事项：{summary}',
        'hover.saving': '正在保存',
        'row.mark': '点亮「手动进行中」小灯',
        'row.unmark': '熄灭「手动进行中」小灯',
        'row.markAria': '把这条会话标记为手动进行中',
        'row.unmarkAria': '取消这条会话的手动进行中标记',
        'row.busy': '正在更新手动进行中状态',
        'trailing.aria': '已手动标记为进行中',
        'menu.mark': '标记为手动进行中',
        'menu.unmark': '取消手动进行中标记',
        'menu.complete': '完成待办：{summary}',
        'menu.cancel': '取消待办：{summary}',
        'toast.close': '关闭通知',
        'error.actionFailed': '操作没有成功，请稍后再试。',
        'error.notFound': '这条事项已不存在，列表已刷新。',
      },
      en: {
        'mark.aria': 'Continue-doings: {count} waiting on you',
        'hover.title': 'Waiting on you',
        'auto.title': 'Next step from the latest answer',
        'auto.badge': 'Auto',
        'hover.more': '{count} more',
        'kind.decision': 'Decide',
        'kind.action': 'Act',
        'kind.waiting': 'Waiting',
        'hover.complete': 'Done',
        'hover.cancel': 'Cancel item',
        'hover.completeAria': 'Complete item: {summary}',
        'hover.cancelAria': 'Cancel item: {summary}',
        'hover.saving': 'Saving',
        'row.mark': 'Light the manual In progress lamp',
        'row.unmark': 'Turn off the manual In progress lamp',
        'row.markAria': 'Mark this conversation as manually in progress',
        'row.unmarkAria': 'Clear the manual in-progress mark for this conversation',
        'row.busy': 'Updating manual in-progress state',
        'trailing.aria': 'Manually marked as in progress',
        'menu.mark': 'Mark as manually in progress',
        'menu.unmark': 'Clear manual in-progress mark',
        'menu.complete': 'Complete item: {summary}',
        'menu.cancel': 'Cancel item: {summary}',
        'toast.close': 'Dismiss notification',
        'error.actionFailed': 'That did not work. Try again in a moment.',
        'error.notFound': 'That item no longer exists. The list has been refreshed.',
      },
    }

    const CSS = [
      '.oi-leading-mark { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 16px; height: 20px; color: var(--dsw-alias-state-business-primary); }',
      '.oi-leading-mark svg, .oi-trailing-mark svg, .oi-icon-button svg, .oi-hover svg { display: block; }',
      '.oi-trailing-mark { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 16px; height: 20px; color: var(--dsw-alias-state-done-primary); background: radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--dsw-alias-state-done-primary) 26%, transparent) 0 34%, transparent 72%); filter: drop-shadow(0 0 4px color-mix(in srgb, var(--dsw-alias-state-done-primary) 66%, transparent)); }',
      '.oi-icon-button { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; margin: -4px; border: none; border-radius: var(--dsw-radius-xs); padding: 0; background: transparent; cursor: pointer; color: var(--dsw-alias-label-tertiary); transition: color 140ms ease, transform 140ms ease, filter 140ms ease; }',
      '.oi-icon-button:hover:not(:disabled) { color: var(--dsw-alias-label-primary); }',
      '.oi-icon-button.is-lit { color: var(--dsw-alias-state-done-primary); filter: drop-shadow(0 0 4px color-mix(in srgb, var(--dsw-alias-state-done-primary) 72%, transparent)); }',
      '.oi-icon-button.is-lit:hover:not(:disabled) { color: var(--dsw-alias-state-done-primary); }',
      '.oi-icon-button:active:not(:disabled) { transform: scale(0.94); }',
      '.oi-icon-button:focus-visible { outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: -2px; }',
      '.oi-icon-button:disabled { opacity: 0.55; cursor: default; }',
      '.oi-hover-stack { display: flex; flex-direction: column; gap: 8px; }',
      '.oi-hover { display: flex; flex-direction: column; gap: 8px; padding-block: 2px; }',
      '.oi-auto { gap: 6px; padding-top: 8px; border-top: 1px solid color-mix(in srgb, var(--dsw-alias-hovercard-label-tertiary) 28%, transparent); }',
      '.oi-auto-title { font-size: 12px; line-height: 17px; color: var(--dsw-alias-hovercard-label-primary); overflow-wrap: anywhere; }',
      '.oi-auto-badge { flex: none; display: inline-flex; align-items: center; padding: 1px 6px; border: 1px solid color-mix(in srgb, var(--dsw-alias-hovercard-label-tertiary) 40%, transparent); border-radius: 999px; font-size: 10px; line-height: 14px; color: var(--dsw-alias-hovercard-label-secondary); }',
      '.oi-auto .oi-hover-title svg { color: var(--dsw-alias-hovercard-label-secondary); }',
      '.oi-auto-summary { color: var(--dsw-alias-hovercard-label-secondary); }',
      '.oi-hover-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; line-height: 16px; color: var(--dsw-alias-hovercard-label-secondary); }',
      '.oi-hover-title { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }',
      '.oi-hover-title svg { flex: none; color: var(--dsw-alias-state-business-primary); }',
      '.oi-hover-more { flex: none; font-size: 12px; line-height: 16px; color: var(--dsw-alias-hovercard-label-tertiary); }',
      '.oi-hover-item { display: flex; align-items: flex-start; gap: 8px; min-width: 0; }',
      '.oi-kind { flex: none; display: inline-flex; align-items: center; padding: 2px 7px; border-radius: 999px; white-space: nowrap; font-size: 11px; line-height: 16px; color: var(--dsw-alias-hovercard-label-primary); background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 36%, transparent); }',
      '.oi-summary { min-width: 0; overflow-wrap: anywhere; font-size: 12px; line-height: 17px; color: var(--dsw-alias-hovercard-label-primary); }',
      '.oi-hover-actions { display: flex; align-items: center; gap: 8px; }',
      '.oi-hover-button { appearance: none; display: inline-flex; align-items: center; justify-content: center; min-height: 28px; box-sizing: border-box; border: 1px solid color-mix(in srgb, var(--dsw-alias-hovercard-label-tertiary) 45%, transparent); border-radius: var(--dsw-radius-sm); padding: 4px 10px; background: transparent; color: var(--dsw-alias-hovercard-label-secondary); font: inherit; font-size: 12px; line-height: 18px; cursor: pointer; }',
      '.oi-hover-button:hover:not(:disabled) { color: var(--dsw-alias-hovercard-label-primary); border-color: var(--dsw-alias-hovercard-label-secondary); }',
      '.oi-hover-button.oi-complete { color: var(--dsw-alias-hovercard-label-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary) 65%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 24%, transparent); }',
      '.oi-hover-button:focus-visible { outline: 2px solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 1px; }',
      '.oi-hover-button:disabled { opacity: 0.55; cursor: default; }',
      '.oi-menu-item { width: 100%; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }',
      '.oi-menu-item:disabled { opacity: 0.55; cursor: default; }',
      '.oi-menu-item:focus-visible { outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: -2px; }',
      '.oi-toast { position: fixed; z-index: 1200; right: 22px; bottom: 22px; display: flex; align-items: flex-start; gap: 10px; max-width: min(380px, calc(100vw - 28px)); box-sizing: border-box; border: 1px solid var(--dsw-alias-border-l2); border-radius: var(--dsw-radius-md); padding: 10px 12px; background: var(--dsw-alias-bg-overlay); color: var(--dsw-alias-label-primary); box-shadow: var(--dsw-shadow-lv3); font-size: 12px; line-height: 18px; pointer-events: auto; }',
      '.oi-toast-text { flex: 1; }',
      '.oi-toast-close { flex: none; border: 0; padding: 0; background: transparent; color: inherit; cursor: pointer; opacity: 0.72; font-size: 16px; line-height: 1; }',
      '.oi-toast-close:hover { opacity: 1; }',
      '@media (prefers-reduced-motion: reduce) { .oi-icon-button { transition: none; } }',
    ].join('\n')

    // ---------------------------------------------------------------------
    // Shared Client store: one poll, all Session rows.
    // ---------------------------------------------------------------------

    let snapshot = {
      status: 'loading',
      bootId: null,
      revision: -1,
      sessions: {},
      suggestions: {},
      suggestionsRevision: -1,
      pending: {},
      toast: null,
    }
    const listeners = new Set()
    let toastSeq = 0
    let refreshInFlight = null
    let pollTimer = null
    let pollingStarted = false
    let removeFocusListener = null
    let removeVisibilityListener = null

    function emit(patch) {
      snapshot = { ...snapshot, ...patch }
      for (const listener of [...listeners]) listener()
    }

    function subscribe(listener) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    }

    function getSnapshot() {
      return snapshot
    }

    function useSnapshot() {
      return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
    }

    function useSession(sessionId) {
      return useSnapshot().sessions[sessionId] || EMPTY_SESSION
    }

    function setPending(key, on) {
      const pending = { ...snapshot.pending }
      if (on) pending[key] = true
      else delete pending[key]
      emit({ pending })
    }

    function showToast(code) {
      toastSeq += 1
      emit({ toast: { id: toastSeq, code: code || 'action_failed' } })
    }

    function dismissToast(id) {
      if (snapshot.toast && snapshot.toast.id === id) emit({ toast: null })
    }

    function sanitizeSessions(raw) {
      const sessions = {}
      if (!raw || typeof raw !== 'object') return sessions
      for (const [sessionId, rawSession] of Object.entries(raw)) {
        if (!sessionId || !rawSession || typeof rawSession !== 'object') continue
        const openItems = []
        if (Array.isArray(rawSession.openItems)) {
          for (const item of rawSession.openItems) {
            if (!item || typeof item !== 'object') continue
            if (typeof item.id !== 'string' || typeof item.summary !== 'string' || item.summary.length === 0) continue
            openItems.push({
              id: item.id,
              summary: item.summary,
              kind: KIND_KEYS.includes(item.kind) ? item.kind : 'action',
              createdAt: typeof item.createdAt === 'number' ? item.createdAt : 0,
              updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : 0,
            })
          }
        }
        const inProgress = rawSession.inProgress === true
        if (openItems.length === 0 && !inProgress) continue
        sessions[sessionId] = { openItems, inProgress }
      }
      return sessions
    }

    function sanitizeSuggestions(raw) {
      const suggestions = {}
      if (!raw || typeof raw !== 'object') return suggestions
      for (const [sessionId, entry] of Object.entries(raw)) {
        if (!sessionId || !entry || typeof entry !== 'object') continue
        if (typeof entry.summary !== 'string' || entry.summary.length === 0) continue
        suggestions[sessionId] = {
          title: typeof entry.title === 'string' ? entry.title : '',
          summary: entry.summary,
        }
      }
      return suggestions
    }

    function applyPayload(payload, force = false) {
      if (!payload || payload.ok === false || typeof payload.bootId !== 'string') {
        throw new Error('Continue-doings state response is invalid.')
      }
      if (typeof payload.revision !== 'number' || !Number.isFinite(payload.revision)) {
        throw new Error('Continue-doings revision is invalid.')
      }
      const suggestionsRevision = Number.isFinite(payload.suggestionsRevision) ? payload.suggestionsRevision : 0
      const sameBoot = snapshot.bootId === payload.bootId
      if (sameBoot && payload.revision < snapshot.revision) return false
      if (!force && sameBoot && payload.revision === snapshot.revision
        && suggestionsRevision === snapshot.suggestionsRevision && snapshot.status === 'ready') return false
      emit({
        status: 'ready',
        bootId: payload.bootId,
        revision: payload.revision,
        sessions: sanitizeSessions(payload.sessions),
        suggestions: sanitizeSuggestions(payload.suggestions),
        suggestionsRevision,
      })
      return true
    }

    async function readState() {
      const response = await fetch(`${API}/state`, {
        credentials: 'same-origin',
        headers: { accept: 'application/json' },
        cache: 'no-store',
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok || !payload || payload.ok !== true) {
        const error = new Error(payload?.error?.message || `Continue-doings read failed (${response.status}).`)
        error.code = payload?.error?.code || 'action_failed'
        throw error
      }
      return payload
    }

    function refresh() {
      if (refreshInFlight) return refreshInFlight
      refreshInFlight = (async () => {
        try {
          applyPayload(await readState())
        } catch {
          if (snapshot.status !== 'ready') emit({ status: 'unavailable' })
        } finally {
          refreshInFlight = null
        }
      })()
      return refreshInFlight
    }

    async function post(path, body) {
      const response = await fetch(`${API}${path}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify(body),
        cache: 'no-store',
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok || !payload || payload.ok !== true) {
        const error = new Error(payload?.error?.message || `Continue-doings update failed (${response.status}).`)
        error.code = payload?.error?.code || 'action_failed'
        throw error
      }
      return payload
    }

    async function mutate(pendingKey, path, body) {
      if (snapshot.pending[pendingKey]) return false
      setPending(pendingKey, true)
      try {
        const payload = await post(path, body)
        applyPayload(payload, true)
        return true
      } catch (error) {
        showToast(error?.code || 'action_failed')
        void refresh()
        return false
      } finally {
        if (snapshot.pending[pendingKey]) setPending(pendingKey, false)
      }
    }

    function toggleInProgress(sessionId, next) {
      return mutate(`toggle:${sessionId}`, '/in-progress', { sessionId, inProgress: next })
    }

    function closeItem(sessionId, itemId, resolution) {
      return mutate(`close:${sessionId}:${itemId}`, '/items/close', { sessionId, id: itemId, resolution })
    }

    function armPolling() {
      if (pollTimer !== null) clearInterval(pollTimer)
      pollTimer = null
      if (!pollingStarted) return
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      pollTimer = setInterval(() => { void refresh() }, POLL_MS)
    }

    function startPolling() {
      if (pollingStarted) return
      pollingStarted = true
      if (typeof document !== 'undefined') {
        const onVisibility = () => {
          armPolling()
          if (document.visibilityState === 'visible') void refresh()
        }
        const onFocus = () => { if (document.visibilityState !== 'hidden') void refresh() }
        document.addEventListener('visibilitychange', onVisibility)
        window.addEventListener('focus', onFocus)
        removeVisibilityListener = () => document.removeEventListener('visibilitychange', onVisibility)
        removeFocusListener = () => window.removeEventListener('focus', onFocus)
      }
      armPolling()
      void refresh()
    }

    function stopPolling() {
      pollingStarted = false
      if (pollTimer !== null) clearInterval(pollTimer)
      pollTimer = null
      if (removeVisibilityListener) removeVisibilityListener()
      if (removeFocusListener) removeFocusListener()
      removeVisibilityListener = null
      removeFocusListener = null
    }

    // ---------------------------------------------------------------------
    // Presentational primitives (no Harness Client package imports).
    // ---------------------------------------------------------------------

    function OpenLoopIcon({ size = 14 }) {
      return h('svg', {
        viewBox: '0 0 16 16', width: size, height: size, fill: 'none', 'aria-hidden': true,
      },
      h('path', {
        d: 'M11.4 4.3A5 5 0 1 0 12.9 8',
        stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round',
      }),
      h('circle', { cx: 12.8, cy: 4.4, r: 1.25, fill: 'currentColor' }))
    }

    function LampIcon({ lit = false, size = 16 }) {
      return h('svg', {
        viewBox: '0 0 24 24', width: size, height: size, fill: 'none', 'aria-hidden': true,
      },
      h('path', {
        d: 'M12 2.8c1.1 3.2 5.5 5.6 5.5 10.4a5.5 5.5 0 1 1-11 0c0-1.7.6-3.2 1.8-4.7.2 1.1.9 1.8 1.8 2.2.1-3 .5-5.5 1.9-7.9Z',
        fill: lit ? 'currentColor' : 'none',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinejoin: 'round',
      }))
    }

    function OpenItemsMark({ sessionId, t }) {
      const session = useSession(sessionId)
      if (session.openItems.length === 0) return null
      return h('span', {
        className: 'oi-leading-mark',
        role: 'img',
        'aria-label': t('mark.aria', { count: session.openItems.length }),
        'data-open-items-mark': '',
        onClick: (event) => { event.stopPropagation() },
      }, h(OpenLoopIcon, { size: 14 }))
    }

    function InProgressMark({ sessionId, t }) {
      const session = useSession(sessionId)
      if (!session.inProgress) return null
      return h('span', {
        className: 'oi-trailing-mark',
        role: 'img',
        'aria-label': t('trailing.aria'),
        'data-open-items-active': '',
        onClick: (event) => { event.stopPropagation() },
      }, h(LampIcon, { lit: true, size: 14 }))
    }

    function InProgressButton({ sessionId, t }) {
      const snap = useSnapshot()
      const session = snap.sessions[sessionId] || EMPTY_SESSION
      const on = session.inProgress === true
      const busy = Boolean(snap.pending[`toggle:${sessionId}`])
      const label = busy ? t('row.busy') : t(on ? 'row.unmarkAria' : 'row.markAria')
      return h('button', {
        type: 'button',
        className: `oi-icon-button${on ? ' is-lit' : ''}`,
        'aria-pressed': on,
        'aria-label': label,
        title: busy ? t('row.busy') : t(on ? 'row.unmark' : 'row.mark'),
        disabled: busy,
        'data-open-items-toggle': '',
        onClick: () => { void toggleInProgress(sessionId, !on) },
      }, h(LampIcon, { lit: on, size: 16 }))
    }

    function InProgressMenuItem({ sessionId, useMenuOpenState, t }) {
      const snap = useSnapshot()
      const session = snap.sessions[sessionId] || EMPTY_SESSION
      const on = session.inProgress === true
      const busy = Boolean(snap.pending[`toggle:${sessionId}`])
      const [, setMenuOpen] = useMenuOpenState()
      return h('button', {
        type: 'button',
        role: 'menuitem',
        className: 'oi-menu-item',
        disabled: busy,
        onClick: () => {
          setMenuOpen(false)
          void toggleInProgress(sessionId, !on)
        },
      }, t(on ? 'menu.unmark' : 'menu.mark'))
    }

    // Keyboard, assistive-technology, and touch route to the same latest item
    // shown in the pointer-only native hover card. Closing the latest reveals
    // the next one on the next menu opening; no extra management surface.
    function OpenItemsMenuActions({ sessionId, useMenuOpenState, t }) {
      const snap = useSnapshot()
      const session = snap.sessions[sessionId] || EMPTY_SESSION
      const latest = session.openItems[0]
      const [, setMenuOpen] = useMenuOpenState()
      if (!latest) return null
      const busy = Boolean(snap.pending[`close:${sessionId}:${latest.id}`])
      const close = (resolution) => {
        setMenuOpen(false)
        void closeItem(sessionId, latest.id, resolution)
      }
      return h(Fragment, null,
        h('button', {
          type: 'button',
          role: 'menuitem',
          className: 'oi-menu-item',
          disabled: busy,
          onClick: () => { close('completed') },
        }, t('menu.complete', { summary: latest.summary })),
        h('button', {
          type: 'button',
          role: 'menuitem',
          className: 'oi-menu-item',
          disabled: busy,
          onClick: () => { close('cancelled') },
        }, t('menu.cancel', { summary: latest.summary })))
    }

    function NextStepIcon({ size = 13 }) {
      return h('svg', {
        viewBox: '0 0 16 16', width: size, height: size, fill: 'none', 'aria-hidden': true,
      },
      h('circle', { cx: 8, cy: 8, r: 6, stroke: 'currentColor', strokeWidth: 1.4 }),
      h('path', {
        d: 'M5.4 8h5M8.4 6l2 2-2 2', stroke: 'currentColor', strokeWidth: 1.4,
        strokeLinecap: 'round', strokeLinejoin: 'round',
      }))
    }

    function OpenItemsHover({ sessionId, t }) {
      const snap = useSnapshot()
      const session = snap.sessions[sessionId] || EMPTY_SESSION
      const items = session.openItems
      const suggestion = snap.suggestions[sessionId]
      if (items.length === 0 && !suggestion) return null
      const latest = items[0]
      const extra = items.length - 1
      const busy = Boolean(latest && snap.pending[`close:${sessionId}:${latest.id}`])
      const explicit = latest
        ? h('div', { className: 'oi-hover', 'data-open-items-hover': '', 'aria-busy': busy || undefined },
          h('div', { className: 'oi-hover-head' },
            h('span', { className: 'oi-hover-title' },
              h(OpenLoopIcon, { size: 13 }),
              t('hover.title')),
            extra > 0 ? h('span', { className: 'oi-hover-more' }, t('hover.more', { count: extra })) : null),
          h('div', { className: 'oi-hover-item' },
            h('span', { className: 'oi-kind' }, t(`kind.${latest.kind}`)),
            h('span', { className: 'oi-summary' }, latest.summary)),
          h('div', { className: 'oi-hover-actions' },
            h('button', {
              type: 'button',
              className: 'oi-hover-button oi-complete',
              disabled: busy,
              'aria-label': busy ? t('hover.saving') : t('hover.completeAria', { summary: latest.summary }),
              onClick: () => { void closeItem(sessionId, latest.id, 'completed') },
            }, busy ? t('hover.saving') : t('hover.complete')),
            h('button', {
              type: 'button',
              className: 'oi-hover-button',
              disabled: busy,
              'aria-label': busy ? t('hover.saving') : t('hover.cancelAria', { summary: latest.summary }),
              onClick: () => { void closeItem(sessionId, latest.id, 'cancelled') },
            }, t('hover.cancel'))))
        : null
      const auto = suggestion
        ? h('section', {
          className: 'oi-hover oi-auto',
          'data-open-items-auto': '',
          'aria-label': t('auto.title'),
        },
        h('div', { className: 'oi-hover-head' },
          h('span', { className: 'oi-hover-title' },
            h(NextStepIcon, { size: 13 }),
            t('auto.title')),
          h('span', { className: 'oi-auto-badge' }, t('auto.badge'))),
        suggestion.title ? h('div', { className: 'oi-auto-title' }, suggestion.title) : null,
        h('div', { className: 'oi-summary oi-auto-summary' }, suggestion.summary))
        : null
      return h('div', { className: 'oi-hover-stack', 'data-open-items-stack': '' }, explicit, auto)
    }

    function OpenItemsToast({ t }) {
      const snap = useSnapshot()
      const toast = snap.toast
      useEffect(() => {
        if (!toast) return undefined
        const timer = setTimeout(() => { dismissToast(toast.id) }, 5200)
        return () => { clearTimeout(timer) }
      }, [toast?.id])
      if (!toast) return null
      const notFound = toast.code === 'open_item_not_found' || toast.code === 'not_found'
      return h('div', { className: 'oi-toast', role: 'alert', 'data-open-items-toast': '' },
        h('span', { className: 'oi-toast-text' }, t(notFound ? 'error.notFound' : 'error.actionFailed')),
        h('button', {
          type: 'button',
          className: 'oi-toast-close',
          'aria-label': t('toast.close'),
          onClick: () => { dismissToast(toast.id) },
        }, '×'))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICTIONARIES), 'open-items: dictionaries')
        ctx.effect(() => {
          const style = document.createElement('style')
          style.dataset.openItems = 'styles'
          style.textContent = CSS
          document.head.appendChild(style)
          return () => { style.remove() }
        }, 'open-items: styles')
        ctx.effect(() => {
          startPolling()
          return stopPolling
        }, 'open-items: state polling')

        ctx.slots.inject('sidebar.session.row.leading', () => ctx.slots.register({
          name: 'sidebar.session.row.leading', id: 'open-items-mark', order: 20, locale: NS,
        }, OpenItemsMark))
        ctx.slots.inject('sidebar.session.row.hover', () => ctx.slots.register({
          name: 'sidebar.session.row.hover', id: 'open-items-hover', order: 20, locale: NS,
        }, OpenItemsHover))
        ctx.slots.inject('sidebar.workspaces.session.row.action', () => ctx.slots.register({
          name: 'sidebar.workspaces.session.row.action', id: 'open-items-toggle', order: 150, locale: NS,
        }, InProgressButton))
        ctx.slots.inject('sidebar.session.row.trailing', () => ctx.slots.register({
          name: 'sidebar.session.row.trailing', id: 'open-items-active', order: 20, locale: NS,
        }, InProgressMark))
        ctx.slots.inject('sidebar.workspaces.session.menu.item', () => ctx.slots.register({
          name: 'sidebar.workspaces.session.menu.item', id: 'open-items-menu-actions', order: 540, locale: NS,
        }, OpenItemsMenuActions))
        ctx.slots.inject('sidebar.workspaces.session.menu.item', () => ctx.slots.register({
          name: 'sidebar.workspaces.session.menu.item', id: 'open-items-toggle-menu', order: 550, locale: NS,
        }, InProgressMenuItem))
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay', id: 'open-items-toast', order: 70, locale: NS,
        }, OpenItemsToast))
      },
    }
  },
})
