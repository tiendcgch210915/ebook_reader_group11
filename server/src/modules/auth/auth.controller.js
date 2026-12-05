import * as service from './auth.service.js'
import * as otp from './otp.service.js'

export async function register(req, res) {
  res.status(201).json(await otp.register(req.valid.body))
}

export async function verifyEmail(req, res) {
  res.json(await otp.verifyEmail(req.valid.body))
}

export async function resendOtp(req, res) {
  res.json(await otp.resendOtp(req.valid.body))
}

export async function login(req, res) {
  res.json(await service.login(req.valid.body))
}

export async function getMe(req, res) {
  res.json(await service.getMe(req.user.id))
}
