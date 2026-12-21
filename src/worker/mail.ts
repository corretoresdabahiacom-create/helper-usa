import type { Env } from './core';

type Lang = 'en' | 'pt' | 'es';
const T = {
  verify: {
    en: { s: 'Confirm your Helper Connect email', b: (u: string) => `Welcome to Helper Connect.\n\nConfirm your email to activate your account:\n${u}\n\nThis link expires in 24 hours. If you did not create this account, ignore this message.` },
    pt: { s: 'Confirme seu e-mail do Helper Connect', b: (u: string) => `Bem-vindo ao Helper Connect.\n\nConfirme seu e-mail para ativar sua conta:\n${u}\n\nEste link expira em 24 horas. Se você não criou esta conta, ignore esta mensagem.` },
    es: { s: 'Confirma tu correo de Helper Connect', b: (u: string) => `Bienvenido a Helper Connect.\n\nConfirma tu correo para activar tu cuenta:\n${u}\n\nEste enlace vence en 24 horas. Si no creaste esta cuenta, ignora este mensaje.` },
  },
  reset: {
    en: { s: 'Reset your Helper Connect password', b: (u: string) => `Use this link to choose a new password:\n${u}\n\nIt expires in 1 hour. If you did not request this, ignore this message.` },
    pt: { s: 'Redefina sua senha do Helper Connect', b: (u: string) => `Use este link para escolher uma nova senha:\n${u}\n\nEle expira em 1 hora. Se você não solicitou, ignore esta mensagem.` },
    es: { s: 'Restablece tu contraseña de Helper Connect', b: (u: string) => `Usa este enlace para elegir una nueva contraseña:\n${u}\n\nVence en 1 hora. Si no lo solicitaste, ignora este mensaje.` },
  },
};

/** Sends via Resend (free tier, needs API key). Returns false when no provider is configured. */
export async function sendAuthEmail(env: Env, kind: 'verify' | 'reset', to: string, lang: Lang, token: string, origin: string): Promise<boolean> {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) return false;
  const path = kind === 'verify' ? 'verify-email' : 'reset-password';
  const url = `${env.APP_ORIGIN ?? origin}/${path}?token=${encodeURIComponent(token)}`;
  const tpl = T[kind][lang];
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject: tpl.s, text: tpl.b(url) }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// ───── security notices (always sent when an email provider is configured; not governed by marketing/notification preferences) ─────
export type SecurityNotice = 'password_changed' | 'password_reset' | 'two_factor_enabled' | 'two_factor_disabled' | 'recovery_codes_regenerated' | 'new_device_login' | 'account_locked';
export interface NoticeInfo { device?: string | null; country?: string | null; at: string }

const NOTICE: Record<SecurityNotice, Record<Lang, { s: string; b: string }>> = {
  password_changed: {
    en: { s: 'Your Helper Connect password was changed', b: 'The password on your Helper Connect account was changed. Other devices were signed out.' },
    pt: { s: 'Sua senha do Helper Connect foi alterada', b: 'A senha da sua conta Helper Connect foi alterada. Os outros dispositivos foram desconectados.' },
    es: { s: 'Tu contraseña de Helper Connect fue cambiada', b: 'La contraseña de tu cuenta de Helper Connect fue cambiada. Los demás dispositivos se desconectaron.' },
  },
  password_reset: {
    en: { s: 'Your Helper Connect password was reset', b: 'Your password was reset using an email link. All devices were signed out.' },
    pt: { s: 'Sua senha do Helper Connect foi redefinida', b: 'Sua senha foi redefinida por um link enviado ao e-mail. Todos os dispositivos foram desconectados.' },
    es: { s: 'Tu contraseña de Helper Connect fue restablecida', b: 'Tu contraseña se restableció con un enlace enviado al correo. Todos los dispositivos se desconectaron.' },
  },
  two_factor_enabled: {
    en: { s: 'Two-factor authentication was turned on', b: 'Two-factor authentication was turned on for your account. Other devices were signed out.' },
    pt: { s: 'A verificação em duas etapas foi ativada', b: 'A verificação em duas etapas foi ativada na sua conta. Os outros dispositivos foram desconectados.' },
    es: { s: 'Se activó la verificación en dos pasos', b: 'Se activó la verificación en dos pasos en tu cuenta. Los demás dispositivos se desconectaron.' },
  },
  two_factor_disabled: {
    en: { s: 'Two-factor authentication was turned off', b: 'Two-factor authentication was turned off for your account.' },
    pt: { s: 'A verificação em duas etapas foi desativada', b: 'A verificação em duas etapas foi desativada na sua conta.' },
    es: { s: 'Se desactivó la verificación en dos pasos', b: 'Se desactivó la verificación en dos pasos en tu cuenta.' },
  },
  recovery_codes_regenerated: {
    en: { s: 'New recovery codes were generated', b: 'New two-factor recovery codes were generated; the old ones no longer work.' },
    pt: { s: 'Novos códigos de recuperação foram gerados', b: 'Novos códigos de recuperação da verificação em duas etapas foram gerados; os antigos deixaram de funcionar.' },
    es: { s: 'Se generaron nuevos códigos de recuperación', b: 'Se generaron nuevos códigos de recuperación de la verificación en dos pasos; los anteriores ya no funcionan.' },
  },
  new_device_login: {
    en: { s: 'New sign-in to Helper Connect', b: 'Your account was signed in from a device we have not seen before.' },
    pt: { s: 'Novo acesso ao Helper Connect', b: 'Sua conta foi acessada a partir de um dispositivo que ainda não conhecemos.' },
    es: { s: 'Nuevo acceso a Helper Connect', b: 'Se accedió a tu cuenta desde un dispositivo que aún no conocemos.' },
  },
  account_locked: {
    en: { s: 'Helper Connect: sign-in temporarily blocked', b: 'There were several failed sign-in attempts on your account, so sign-in is blocked for a short time.' },
    pt: { s: 'Helper Connect: acesso temporariamente bloqueado', b: 'Houve várias tentativas de acesso malsucedidas na sua conta, então o acesso ficou bloqueado por um curto período.' },
    es: { s: 'Helper Connect: acceso bloqueado temporalmente', b: 'Hubo varios intentos de acceso fallidos en tu cuenta, por lo que el acceso quedó bloqueado por un tiempo breve.' },
  },
};
const FOOT: Record<Lang, string> = {
  en: 'If this was not you, reset your password now (Forgot password) and contact support.',
  pt: 'Se não foi você, redefina sua senha agora (Esqueci a senha) e fale com o suporte.',
  es: 'Si no fuiste tú, restablece tu contraseña ahora (Olvidé mi contraseña) y contacta a soporte.',
};
const LBL: Record<Lang, { dev: string; where: string; when: string }> = {
  en: { dev: 'Device', where: 'Country', when: 'Time (UTC)' }, pt: { dev: 'Dispositivo', where: 'País', when: 'Horário (UTC)' }, es: { dev: 'Dispositivo', where: 'País', when: 'Hora (UTC)' },
};

/** Best-effort security notice by email. Never throws and never blocks the action it reports; returns false if no provider is configured. */
export async function sendSecurityNotice(env: Env, kind: SecurityNotice, to: string, lang: Lang, info: NoticeInfo): Promise<boolean> {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) return false;
  const tpl = NOTICE[kind][lang]; const l = LBL[lang];
  const lines = [tpl.b, '', ...(info.device ? [`${l.dev}: ${info.device}`] : []), ...(info.country ? [`${l.where}: ${info.country}`] : []), `${l.when}: ${info.at}`, '', FOOT[lang]];
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject: tpl.s, text: lines.join('\n') }),
    });
    return res.ok;
  } catch { return false; }
}
