function formatDate(value) {
  if (!value) return 'Unavailable'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Unavailable' : date.toLocaleString()
}

function ReplyField({ label, value }) {
  return (
    <div className="space-y-1 rounded-lg border border-border p-3">
      <dt className="text-sm font-semibold">{label}</dt>
      <dd className="whitespace-pre-wrap break-words text-sm">{value || 'Unavailable'}</dd>
    </div>
  )
}

function AvailabilityEvidence({ evidence }) {
  const items = Array.isArray(evidence) ? evidence : []
  return (
    <section className="space-y-2" aria-label="Current availability evidence">
      <h4 className="text-sm font-semibold">Current availability evidence</h4>
      {items.length === 0 && <p className="text-sm text-muted-foreground">No current availability result was returned.</p>}
      {items.map((item, index) => (
        <div key={`${item.name || 'availability'}-${item.checkedAt || index}`} className="space-y-2 rounded-lg border border-border p-3 text-sm">
          <p><span className="font-semibold">Checked:</span> {formatDate(item.checkedAt)}</p>
          <p className="whitespace-pre-wrap break-words">{item.result || 'No availability details returned.'}</p>
          {Array.isArray(item.requestedSlots) && <p className="whitespace-pre-wrap break-words"><span className="font-semibold">Requested openings:</span> {item.requestedSlots.length ? item.requestedSlots.join(', ') : 'None returned'}</p>}
          {Array.isArray(item.alternativeSlots) && <p className="whitespace-pre-wrap break-words"><span className="font-semibold">Alternatives:</span> {item.alternativeSlots.length ? item.alternativeSlots.join(', ') : 'None returned'}</p>}
        </div>
      ))}
    </section>
  )
}

function RagEvidence({ evidence }) {
  const status = evidence?.status || 'unavailable'
  const examples = Array.isArray(evidence?.examples) ? evidence.examples : []
  const included = examples.length > 0
  return (
    <section className="space-y-2" aria-label="RAG examples shown to first agent">
      <h4 className="text-sm font-semibold">RAG examples shown to first agent</h4>
      <p className="text-sm font-medium">Included in first-agent prompt: {status === 'unavailable' ? 'Unable to check' : included ? 'Yes' : 'No'}</p>
      {status === 'unavailable' && <p className="text-sm text-amber-700">RAG retrieval was unavailable for this test.</p>}
      {status === 'no_match' && <p className="text-sm text-muted-foreground">No approved example matched this customer turn.</p>}
      {examples.map((example) => (
        <div key={example.caseID} className="space-y-1 rounded-lg border border-border p-3 text-sm">
          <p className="whitespace-pre-wrap break-words"><span className="font-semibold">Customer:</span> {example.customerMessage || 'No customer text saved'}</p>
          <p className="whitespace-pre-wrap break-words"><span className="font-semibold">Approved reply:</span> {example.approvedReply}</p>
          {example.issueType && <p className="text-muted-foreground">Issue: {example.issueType}</p>}
        </div>
      ))}
      {examples.length > 0 && <p className="text-xs text-muted-foreground">These examples were included in the prompt. The agent may choose different wording based on current guidance.</p>}
    </section>
  )
}

function retrievedStatus(result, type) {
  if (result.retrievalUnavailable) return 'Unable to check'
  return result.retrievedSources?.some((source) => source.type === type) ? 'Yes' : 'No matching content'
}

function RagTestResult({ result }) {
  return (
    <section className="space-y-3 rounded-lg border border-primary/30 bg-card p-3" aria-label="Test reply with RAG">
      <h3 className="text-base font-semibold">Test reply with RAG</h3>
      <p className="text-xs text-muted-foreground">This test creates no SMS or booking. It uses the current studio guidance and available sources.</p>
      <div className="space-y-2">
        <h4 className="text-sm font-semibold">First agent inputs</h4>
        <dl className="grid gap-2 sm:grid-cols-3">
          <ReplyField label="Studio prompt" value={result.activePromptID ? 'Yes' : 'Unable to check'} />
          <ReplyField label="Knowledgebase" value={retrievedStatus(result, 'studio')} />
          <ReplyField label="Conversation playbook" value={retrievedStatus(result, 'playbook')} />
        </dl>
        <RagEvidence evidence={result.stagingRag} />
      </div>
      {result.contextSource === 'sms_history' && <p className="text-xs text-muted-foreground">Saved agent state was unavailable. This test uses SMS history, so the draft may differ from a live reply.</p>}
      {result.simulatedStaffRequest && <p className="text-sm text-amber-700">Staff requested. This test does not notify staff.</p>}
      {result.firstDraft
        ? <ReplyField label="First agent draft" value={result.firstDraft} />
        : <p className="text-sm text-muted-foreground">The first agent produced no reply, so the second agent did not review one.</p>}
      {result.reviewersRun && (
        <div className="space-y-2">
          <h4 className="text-sm font-semibold">Second agent review</h4>
          <dl className="space-y-2">
            {result.overallReviewStatus === 'staff_requested' && <ReplyField label="Overall review" value="Staff requested" />}
            <ReplyField label="History" value={result.decisions?.history} />
            <ReplyField label="Tool results" value={result.decisions?.tools} />
            <ReplyField label="Reason" value={result.reviewReason || 'No reason provided.'} />
            <ReplyField label="Final test reply" value={result.finalReply} />
          </dl>
        </div>
      )}
    </section>
  )
}

export default function ClonedReplySimulationResult({ result, ragTestMode = false }) {
  if (ragTestMode) return <RagTestResult result={result} />
  return (
    <section className="space-y-3 rounded-lg border border-primary/30 bg-card p-3" aria-label="Simulation using current availability">
      <h3 className="text-base font-semibold">{ragTestMode ? 'Test reply with RAG' : 'Simulation using current availability'}</h3>
      <p className="text-xs text-muted-foreground">This preview cannot show what was available when the original reply was sent. No SMS is sent or booking created.</p>
      {result.simulatedStaffRequest && <p className="text-sm text-amber-700">Staff requested. The draft uses the live handoff context; this preview does not notify staff.</p>}
      {result.contextSource === 'sms_history' && <p className="text-xs text-muted-foreground">Saved agent state was unavailable. This preview uses SMS history, so it may differ from a live reply.</p>}
      {result.retrievalUnavailable && <p role="alert" className="text-sm text-destructive">Knowledge retrieval failed, so the draft may be incomplete.</p>}
      <dl className="space-y-2">
        {result.originalReply && <ReplyField label="Next sent SMS (reply unverified)" value={result.originalReply} />}
        {!result.originalReply && <p className="text-sm text-muted-foreground">Simulation started from the customer message; no sent SMS was selected.</p>}
        {result.firstDraft && <ReplyField label="First agent draft" value={result.firstDraft} />}
      </dl>
      {result.reviewersRun && <AvailabilityEvidence evidence={result.availabilityEvidence} />}
      {result.reviewersRun && <section className="space-y-2" aria-label="Current group class evidence">
        <h4 className="text-sm font-semibold">Current group class evidence</h4>
        {result.groupClassEvidence?.length
          ? result.groupClassEvidence.map((item, index) => (
            <ReplyField key={`${item.name}-${index}`} label="getGroupClasses result" value={item.result} />
          ))
          : <p className="text-sm text-muted-foreground">No group class result was returned.</p>}
      </section>}
      {result.reviewersRun && <dl className="space-y-2">
        {result.overallReviewStatus === 'staff_requested' && <ReplyField label="Overall review" value="Staff requested" />}
        <ReplyField label="Second agent decision: history" value={result.decisions?.history} />
        <ReplyField label="Second agent decision: tool results" value={result.decisions?.tools} />
        <ReplyField label="Second agent reason" value={result.reviewReason || 'No reason provided.'} />
        <ReplyField label="Final simulated reply" value={result.finalReply} />
      </dl>}
    </section>
  )
}
