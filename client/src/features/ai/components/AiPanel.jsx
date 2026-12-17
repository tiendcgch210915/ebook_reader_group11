import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useLanguage } from '../../../shared/i18n/useLanguage.js'
import { readerIsDocked } from '../../reader/lib/layout.js'
import '../ai.css'
import { useAiStatus, useAsk, useExplain, useSummarize } from '../api.js'
import { useJumpOnMount } from '../hooks/useJumpOnMount.js'
import { saveJump, scrollToParagraph } from '../lib/jump.js'
import { clearReopen, setReopen } from '../lib/store.js'
import { AiDrawer } from './AiDrawer.jsx'
import { AskTab } from './AskTab.jsx'
import { ExplainTab } from './ExplainTab.jsx'
import { SummaryTab } from './SummaryTab.jsx'

export function AiPanel({ chapterId, open, tab, onTab, onClose, onJump, explanation, headingId }) {
  const { bookId, chapterNo } = useParams()
  const navigate = useNavigate()
  const { language } = useLanguage()
  const [lastRequest, setRequest] = useState(null)
  const [draft, setDraft] = useState('')
  const snapshot = explanation?.quote ?? ''
  const request = lastRequest?.text === snapshot ? lastRequest : null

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

  function runExplain(mode) {
    const same = request?.mode === mode && request.lang === language
    setRequest({ chapterId, text: snapshot, mode, lang: language, at: Date.now() })
    if (same && explain.isError) explain.refetch()
  }

  function jump({ chapterNo: target, paragraph }) {
    if (String(target) === String(chapterNo)) {
      onJump(() => scrollToParagraph(paragraph))
      return
    }
    if (readerIsDocked()) setReopen({ bookId, chapterNo: target, tab: 'ask' })
    saveJump({ bookId, chapterNo: target, paragraph })
    navigate('/read/' + bookId + '/' + target)
  }

  const enabled = status.data?.enabled ?? true
  const common = { enabled, status: status.data, language }
  const panels = {
    explain: (
      <ExplainTab
        snapshot={snapshot}
        request={request}
        query={explain}
        run={runExplain}
        {...common}
      />
    ),
    summary: <SummaryTab chapterId={chapterId} mutation={summarize} {...common} />,
    ask: <AskTab {...{ bookId, chapterId, draft, setDraft, jump }} mutation={ask} {...common} />,
  }

  return (
    <AiDrawer
      tab={tab}
      onTab={onTab}
      onClose={onClose}
      open={open}
      focus={explanation}
      headingId={headingId}
      status={status.data}
    >
      {panels[tab]}
    </AiDrawer>
  )
}
