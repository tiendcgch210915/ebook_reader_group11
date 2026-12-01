import * as service from './audio.service.js'

const generatedStatus = (result) => (result.status === 'READY' ? 200 : 202)

export async function getChapterAudio(req, res) {
  res.set('Cache-Control', 'no-store') // the body may hold a signed URL
  const result = await service.getAudio(req.valid.params.id)
  if (result.status !== 'UNAVAILABLE') return res.json(result)
  const { reason, canGenerate, language } = result
  res.status(404).json({
    message: 'No audio for this chapter yet',
    code: 'AUDIO_NOT_FOUND',
    reason,
    canGenerate,
    language,
    // apiFetch keeps only message/code/errors of an error body, so the details ride here too.
    errors: { reason: [reason], canGenerate: [String(canGenerate)], language: [language] },
  })
}

export async function postChapterAudio(req, res) {
  const result = await service.generate(req.valid.params.id, { voice: 'default' })
  res.status(generatedStatus(result)).json(result)
}

export async function listAdminAudio(req, res) {
  res.json(await service.listAdmin(req.valid.query))
}

export async function postAdminAudio(req, res) {
  const result = await service.generate(req.valid.params.id, req.valid.body)
  res.status(generatedStatus(result)).json(result)
}

export async function deleteAdminAudio(req, res) {
  await service.removeAudio(req.valid.params.id)
  res.sendStatus(204)
}
