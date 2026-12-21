// Strings for the security / privacy (LGPD) features. EN is the default; PT and ES must carry the same keys and placeholders.
const kinds = ['access', 'correction', 'anonymization', 'blocking', 'deletion', 'portability', 'sharing_info', 'consent_revocation', 'processing_info', 'other'] as const;
type K = typeof kinds[number];
const kindEn: Record<K, string> = { access: 'Access to my data', correction: 'Correct my data', anonymization: 'Anonymize data', blocking: 'Block or eliminate unnecessary data', deletion: 'Delete my data', portability: 'Data portability', sharing_info: 'Who my data is shared with', consent_revocation: 'Revoke consent', processing_info: 'Information about processing', other: 'Other request' };
const kindPt: Record<K, string> = { access: 'Acesso aos meus dados', correction: 'Corrigir meus dados', anonymization: 'Anonimizar dados', blocking: 'Bloquear ou eliminar dados desnecessários', deletion: 'Excluir meus dados', portability: 'Portabilidade dos dados', sharing_info: 'Com quem meus dados são compartilhados', consent_revocation: 'Revogar consentimento', processing_info: 'Informações sobre o tratamento', other: 'Outro pedido' };
const kindEs: Record<K, string> = { access: 'Acceso a mis datos', correction: 'Corregir mis datos', anonymization: 'Anonimizar datos', blocking: 'Bloquear o eliminar datos innecesarios', deletion: 'Eliminar mis datos', portability: 'Portabilidad de datos', sharing_info: 'Con quién se comparten mis datos', consent_revocation: 'Revocar consentimiento', processing_info: 'Información sobre el tratamiento', other: 'Otra solicitud' };
const k = (p: string, m: Record<K, string>) => Object.fromEntries(kinds.map((x) => [`${p}${x}`, m[x]]));

export const sec = {
  en: {
    'auth.acceptPrivacy': 'I have read the', 'legal.cookies': 'Cookies', 'legal.rights': 'Data protection & your rights',
    'sec.devices': 'Signed-in devices', 'sec.lastSeen': 'last active', 'sec.unknown': 'Unknown device',
    'sec.events': 'Recent security activity', 'sec.noEvents': 'Nothing yet.',
    'sec.recover': 'Generate new recovery codes', 'sec.recoverHint': 'Old recovery codes stop working. Needs your password and a current code from your authenticator app.',
    'ev.login': 'Signed in', 'ev.login_failed': 'Failed sign-in attempt', 'ev.login_2fa_failed': 'Wrong second-factor code', 'ev.new_device_login': 'Sign-in from a new device', 'ev.account_locked': 'Sign-in temporarily blocked after failed attempts',
    'ev.password_changed': 'Password changed', 'ev.password_reset': 'Password reset by email link', 'ev.password_reset_requested': 'Password reset requested', 'ev.2fa_enabled': 'Two-factor turned on', 'ev.2fa_disabled': 'Two-factor turned off', 'ev.recovery_codes_regenerated': 'Recovery codes regenerated', 'ev.email_verified': 'Email verified',
    'priv.title': 'Privacy center', 'priv.intro': 'Ask for what the law gives you over your data. Every request gets a protocol number and a 15-day answer deadline. Your signed-in session identifies you.',
    'priv.kind': 'Request type', 'priv.details': 'Details (optional)', 'priv.send': 'Send request', 'priv.protocol': 'Protocol', 'priv.due': 'Answer by', 'priv.none': 'No requests yet.', 'priv.created': 'Request registered. Protocol {p}.',
    'priv.status.received': 'Received', 'priv.status.in_progress': 'In progress', 'priv.status.completed': 'Completed', 'priv.status.rejected': 'Rejected',
    'priv.helperReq': 'Request from your helper {n}', 'priv.respond': 'Answer', 'priv.response': 'Answer to the requester', 'priv.answerAs': 'Status', 'priv.controllerNote': 'For your helpers\' data, you are the controller. Answer their requests within 15 days.',
    'priv.consents': 'What you accepted', 'priv.consentRow': '{k} · version {v}', 'priv.consentNone': 'No records.',
    'priv.exportNote': 'Your full data export is below.', 'priv.helperTitle': 'Your privacy rights', 'priv.helperIntro': 'You can ask {who} to access, correct or delete your data. They are the one who decides, and they must answer within 15 days.', 'priv.helperSent': 'Sent. Protocol {p}. Keep it to follow up.', 'priv.helperOpen': 'Make a privacy request',
    'cookie.notice': 'Helper Connect uses one essential cookie to keep you signed in. No analytics or advertising cookies.', 'cookie.ok': 'Got it', 'cookie.more': 'Cookie policy',
    'admin.alerts': 'Alerts', 'admin.incidents': 'Incidents', 'admin.privacy': 'Privacy requests', 'admin.password': 'Confirm with your admin password', 'admin.ack': 'Acknowledge', 'admin.noAlerts': 'No alerts.',
    'admin.incTitle': 'Title', 'admin.incSeverity': 'Severity', 'admin.incDesc': 'What happened', 'admin.incOpen': 'Open incident', 'admin.incNote': 'Note for the timeline', 'admin.incStatus': 'Status', 'admin.incAnpd': 'ANPD notification required?',
    'admin.incAnpdNotified': 'A human notified the ANPD (record only)', 'admin.incSubjectsNotified': 'A human notified the affected people (record only)', 'admin.incSave': 'Add to timeline', 'admin.incWarn': 'This register does not contact the ANPD or anyone else. After a relevant incident, legal counsel decides and notifies within 3 business days. Entries are kept at least 5 years.',
    'err.reauth_required': 'Wrong password for this sensitive action.', 'err.forbidden_role': 'Your admin role does not allow this.', 'err.same_password': 'Choose a password different from the current one.', 
    ...k('priv.k.', kindEn),
  },
  pt: {
    'auth.acceptPrivacy': 'Li a', 'legal.cookies': 'Cookies', 'legal.rights': 'Proteção de dados e seus direitos',
    'sec.devices': 'Dispositivos conectados', 'sec.lastSeen': 'último uso', 'sec.unknown': 'Dispositivo desconhecido',
    'sec.events': 'Atividade de segurança recente', 'sec.noEvents': 'Nada ainda.',
    'sec.recover': 'Gerar novos códigos de recuperação', 'sec.recoverHint': 'Os códigos antigos deixam de funcionar. Exige sua senha e um código atual do aplicativo autenticador.',
    'ev.login': 'Acesso realizado', 'ev.login_failed': 'Tentativa de acesso malsucedida', 'ev.login_2fa_failed': 'Código do segundo fator incorreto', 'ev.new_device_login': 'Acesso de um novo dispositivo', 'ev.account_locked': 'Acesso bloqueado temporariamente após tentativas falhas',
    'ev.password_changed': 'Senha alterada', 'ev.password_reset': 'Senha redefinida por link de e-mail', 'ev.password_reset_requested': 'Redefinição de senha solicitada', 'ev.2fa_enabled': 'Verificação em duas etapas ativada', 'ev.2fa_disabled': 'Verificação em duas etapas desativada', 'ev.recovery_codes_regenerated': 'Códigos de recuperação gerados novamente', 'ev.email_verified': 'E-mail verificado',
    'priv.title': 'Central de privacidade', 'priv.intro': 'Peça o que a lei garante sobre seus dados. Cada pedido recebe um número de protocolo e prazo de resposta de 15 dias. Sua sessão autenticada identifica você.',
    'priv.kind': 'Tipo de pedido', 'priv.details': 'Detalhes (opcional)', 'priv.send': 'Enviar pedido', 'priv.protocol': 'Protocolo', 'priv.due': 'Resposta até', 'priv.none': 'Nenhum pedido ainda.', 'priv.created': 'Pedido registrado. Protocolo {p}.',
    'priv.status.received': 'Recebido', 'priv.status.in_progress': 'Em andamento', 'priv.status.completed': 'Concluído', 'priv.status.rejected': 'Recusado',
    'priv.helperReq': 'Pedido do seu ajudante {n}', 'priv.respond': 'Responder', 'priv.response': 'Resposta ao solicitante', 'priv.answerAs': 'Situação', 'priv.controllerNote': 'Quanto aos dados dos seus ajudantes, você é o controlador. Responda aos pedidos em até 15 dias.',
    'priv.consents': 'O que você aceitou', 'priv.consentRow': '{k} · versão {v}', 'priv.consentNone': 'Sem registros.',
    'priv.exportNote': 'A exportação completa dos seus dados está abaixo.', 'priv.helperTitle': 'Seus direitos de privacidade', 'priv.helperIntro': 'Você pode pedir a {who} acesso, correção ou exclusão dos seus dados. Quem decide é essa pessoa, e a resposta deve vir em até 15 dias.', 'priv.helperSent': 'Enviado. Protocolo {p}. Guarde para acompanhar.', 'priv.helperOpen': 'Fazer um pedido de privacidade',
    'cookie.notice': 'O Helper Connect usa um único cookie essencial para manter você conectado. Sem cookies de análise ou publicidade.', 'cookie.ok': 'Entendi', 'cookie.more': 'Política de cookies',
    'admin.alerts': 'Alertas', 'admin.incidents': 'Incidentes', 'admin.privacy': 'Pedidos de privacidade', 'admin.password': 'Confirme com sua senha de administrador', 'admin.ack': 'Reconhecer', 'admin.noAlerts': 'Sem alertas.',
    'admin.incTitle': 'Título', 'admin.incSeverity': 'Gravidade', 'admin.incDesc': 'O que aconteceu', 'admin.incOpen': 'Abrir incidente', 'admin.incNote': 'Nota para a linha do tempo', 'admin.incStatus': 'Situação', 'admin.incAnpd': 'Comunicação à ANPD necessária?',
    'admin.incAnpdNotified': 'Uma pessoa comunicou a ANPD (apenas registro)', 'admin.incSubjectsNotified': 'Uma pessoa comunicou os afetados (apenas registro)', 'admin.incSave': 'Adicionar à linha do tempo', 'admin.incWarn': 'Este registro não contata a ANPD nem ninguém. Após um incidente relevante, o jurídico decide e comunica em até 3 dias úteis. Os registros ficam guardados por no mínimo 5 anos.',
    'err.reauth_required': 'Senha incorreta para esta ação sensível.', 'err.forbidden_role': 'Seu papel de administrador não permite isto.', 'err.same_password': 'Escolha uma senha diferente da atual.', 
    ...k('priv.k.', kindPt),
  },
  es: {
    'auth.acceptPrivacy': 'He leído el', 'legal.cookies': 'Cookies', 'legal.rights': 'Protección de datos y tus derechos',
    'sec.devices': 'Dispositivos conectados', 'sec.lastSeen': 'último uso', 'sec.unknown': 'Dispositivo desconocido',
    'sec.events': 'Actividad de seguridad reciente', 'sec.noEvents': 'Nada todavía.',
    'sec.recover': 'Generar nuevos códigos de recuperación', 'sec.recoverHint': 'Los códigos anteriores dejan de funcionar. Requiere tu contraseña y un código actual de tu aplicación autenticadora.',
    'ev.login': 'Inicio de sesión', 'ev.login_failed': 'Intento de acceso fallido', 'ev.login_2fa_failed': 'Código del segundo factor incorrecto', 'ev.new_device_login': 'Acceso desde un dispositivo nuevo', 'ev.account_locked': 'Acceso bloqueado temporalmente tras intentos fallidos',
    'ev.password_changed': 'Contraseña cambiada', 'ev.password_reset': 'Contraseña restablecida por enlace de correo', 'ev.password_reset_requested': 'Restablecimiento de contraseña solicitado', 'ev.2fa_enabled': 'Verificación en dos pasos activada', 'ev.2fa_disabled': 'Verificación en dos pasos desactivada', 'ev.recovery_codes_regenerated': 'Códigos de recuperación regenerados', 'ev.email_verified': 'Correo verificado',
    'priv.title': 'Centro de privacidad', 'priv.intro': 'Solicita lo que la ley te garantiza sobre tus datos. Cada solicitud recibe un número de protocolo y un plazo de respuesta de 15 días. Tu sesión autenticada te identifica.',
    'priv.kind': 'Tipo de solicitud', 'priv.details': 'Detalles (opcional)', 'priv.send': 'Enviar solicitud', 'priv.protocol': 'Protocolo', 'priv.due': 'Respuesta hasta', 'priv.none': 'Aún no hay solicitudes.', 'priv.created': 'Solicitud registrada. Protocolo {p}.',
    'priv.status.received': 'Recibida', 'priv.status.in_progress': 'En curso', 'priv.status.completed': 'Completada', 'priv.status.rejected': 'Rechazada',
    'priv.helperReq': 'Solicitud de tu ayudante {n}', 'priv.respond': 'Responder', 'priv.response': 'Respuesta al solicitante', 'priv.answerAs': 'Estado', 'priv.controllerNote': 'Respecto a los datos de tus ayudantes, tú eres el responsable. Responde sus solicitudes en un máximo de 15 días.',
    'priv.consents': 'Lo que aceptaste', 'priv.consentRow': '{k} · versión {v}', 'priv.consentNone': 'Sin registros.',
    'priv.exportNote': 'La exportación completa de tus datos está abajo.', 'priv.helperTitle': 'Tus derechos de privacidad', 'priv.helperIntro': 'Puedes pedir a {who} acceso, corrección o eliminación de tus datos. Esa persona decide y debe responder en un máximo de 15 días.', 'priv.helperSent': 'Enviado. Protocolo {p}. Guárdalo para dar seguimiento.', 'priv.helperOpen': 'Hacer una solicitud de privacidad',
    'cookie.notice': 'Helper Connect usa una sola cookie esencial para mantener tu sesión. Sin cookies de análisis ni publicidad.', 'cookie.ok': 'Entendido', 'cookie.more': 'Política de cookies',
    'admin.alerts': 'Alertas', 'admin.incidents': 'Incidentes', 'admin.privacy': 'Solicitudes de privacidad', 'admin.password': 'Confirma con tu contraseña de administrador', 'admin.ack': 'Reconocer', 'admin.noAlerts': 'Sin alertas.',
    'admin.incTitle': 'Título', 'admin.incSeverity': 'Gravedad', 'admin.incDesc': 'Qué ocurrió', 'admin.incOpen': 'Abrir incidente', 'admin.incNote': 'Nota para la línea de tiempo', 'admin.incStatus': 'Estado', 'admin.incAnpd': '¿Se requiere notificar a la ANPD?',
    'admin.incAnpdNotified': 'Una persona notificó a la ANPD (solo registro)', 'admin.incSubjectsNotified': 'Una persona notificó a los afectados (solo registro)', 'admin.incSave': 'Agregar a la línea de tiempo', 'admin.incWarn': 'Este registro no contacta a la ANPD ni a nadie. Tras un incidente relevante, el área jurídica decide y notifica en un máximo de 3 días hábiles. Los registros se conservan al menos 5 años.',
    'err.reauth_required': 'Contraseña incorrecta para esta acción sensible.', 'err.forbidden_role': 'Tu rol de administrador no permite esto.', 'err.same_password': 'Elige una contraseña distinta de la actual.', 
    ...k('priv.k.', kindEs),
  },
};
export { kinds as PRIVACY_KINDS };
