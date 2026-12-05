import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useParams } from 'react-router'
import { useLanguage } from '../../../shared/i18n/useLanguage.js'
import '../ai.css'
import { useAiStatus, useAsk, useExplain, useSummarize } from '../api.js'
import { useJumpOnMount } from '../hooks/useJumpOnMount.js'
import { useNarrow } from '../hooks/useNarrow.js'
import { useReaderInsets } from '../hooks/useReaderInsets.js'
import { saveJump, scrollToParagraph } from '../lib/jump.js'
import { clearReopen, peekReopen, setReopen } from '../lib/store.js'
import { AiDrawer, DRAWER_WIDTH } from './AiDrawer.jsx'
import { AskTab } from './AskTab.jsx'
import { ExplainTab } from './ExplainTab.jsx'
import { SelectionChip } from './SelectionChip.jsx'
import { SummaryTab } from './SummaryTab.jsx'

// F7 — the reader's AI assistant: a round "AI" launcher on the right edge, an "Explain" chip under
// the selection, and a drawer with the Explain, Summary and Ask tabs. Everything is fixed inside
// the free band between the sticky header/toolbar and F5's audio bar, so it never covers them.
export function AiPanel({ chapterId, selectedText }) {
  const { t } = useTranslation('ai')
  const { bookId, chapterNo } = useParams()
  const navigate = useNavigate()
  const { language } = useLanguage()
  const narrow = useNarrow()
  const insets = useReaderInsets()
  // After a citation jump from another chapter (desktop), the drawer comes back on the Ask tab.
  const [reopen] = useState(() => peekReopen(bookId, chapterNo))
  const [open, setOpen] = useState(Boolean(reopen))
  const [tab, setTab] = useState(reopen?.tab ?? 'explain')
  const [focus, setFocus] = useState({ target: 'tab', n: 0 })
  const [snapshot, setSnapshot] = useState('')
  const [request, setRequest] = useState(null)
  const [draft, setDraft] = useState('')
  const launcher = useRef(null)
  const wasOpen = useRef(open)

  const status = useAiStatus()
  const explain = useExplain(request)
  const summarize = useSummarize(chapterId)
  const ask = useAsk(bookId)
  useJumpOnMount(bookId, chapterNo)

  useEffect(() => {
    clearReopen()
  }, [])

  const refetchStatus = status.refetch
  useEffect(() => {
    if (open) refetchStatus({ cancelRefetch: false })
  }, [open, refetchStatus])

  // Focus goes back to the launcher when the drawer closes.
  useEffect(() => {
    if (wasOpen.current && !open) launcher.current?.focus({ preventScroll: true })
    wasOpen.current = open
  }, [open])

  const openDrawer = (nextTab, target = 'tab') => {
    if (nextTab) setTab(nextTab)
    setOpen(true)
    setFocus((previous) => ({ target, n: previous.n + 1 }))
  }
  const close = useCallback(() => setOpen(false), [])

  // The chip: keep a copy of the selection and open the Explain tab. Nothing is sent until a mode
  // button is pressed.
  const explainSelection = (text) => {
    if (text !== snapshot) {
      setSnapshot(text)
      setRequest(null)
    }
    openDrawer('explain', 'explain')
  }

  // Same (text, mode, lang) as before → the cached answer, or a retry after an error.
  const runExplain = (mode) => {
    const same = request?.text === snapshot && request.mode === mode && request.lang === language
    setRequest({ chapterId, text: snapshot, mode, lang: language, at: Date.now() })
    if (same && explain.isError) explain.refetch()
  }

  // Citation chips. The bottom sheet closes first on mobile so the paragraph is visible.
  const jump = ({ chapterNo: target, paragraph }) => {
    if (narrow) setOpen(false)
    if (String(target) === String(chapterNo)) {
      scrollToParagraph(paragraph)
      return
    }
    if (!narrow) setReopen({ bookId, chapterNo: target, tab: 'ask' })
    saveJump({ bookId, chapterNo: target, paragraph })
    navigate(`/read/${bookId}/${target}`)
  }

  const enabled = status.data ? status.data.enabled : true
  const common = { enabled, status: status.data, language }
  const panels = {
    explain: (
      <ExplainTab snapshot={snapshot} request={request} query={explain} run={runExplain} {...common} />
    ),
    summary: <SummaryTab chapterId={chapterId} mutation={summarize} {...common} />,
    ask: (
      <AskTab
        {...{ bookId, chapterId, draft, setDraft, jump }}
        mutation={ask}
        {...common}
      />
    ),
  }
  const band = { '--ai-top': `${insets.top}px`, '--ai-bottom': `${insets.bottom}px` }

  return (
    <>
      {!open && (
        <button
          ref={launcher}
          type="button"
          className="ai-ui ai-launcher"
          style={band}
          aria-label={t('launcher.label')}
          aria-haspopup="dialog"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => openDrawer()}
        >
          {t('launcher.text')}
        </button>
      )}
      {!(open && narrow) && (
        <SelectionChip
          text={selectedText}
          insets={insets}
          rightInset={open ? DRAWER_WIDTH : 0}
          onExplain={explainSelection}
        />
      )}
      {open && (
        <AiDrawer
          tab={tab}
          onTab={setTab}
          onClose={close}
          focus={focus}
          status={status.data}
          style={band}
        >
          {panels[tab]}
        </AiDrawer>
      )}
    </>
  )
}
