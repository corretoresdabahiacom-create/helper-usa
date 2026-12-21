// Draft legal texts for cookies and data-protection rights. TEMPLATES, not legal advice: an attorney must review them (see docs/DATA_MAP.md).
// Bracketed [FILL IN] items are controller details the operator must complete before production use.
type D = Record<string, string>;

export const extra: Record<'en' | 'pt' | 'es', D> = {
  en: {
    'legal.cookies.body': `# What we use
Helper Connect sets exactly one cookie, named hc_session. It keeps you signed in. It is HttpOnly (scripts cannot read it), SameSite=Strict, Secure on HTTPS, and holds a random token whose hash is stored on the server. It is strictly necessary, so it does not need your consent, and it expires with your session.

# What we do not use
No analytics, advertising, fingerprinting or third-party tracking cookies. The browser stores your language and a "cookie notice seen" flag locally; neither is sent to us.

# Optional bot check
If the operator turns on Cloudflare Turnstile, it loads a script from challenges.cloudflare.com on the sign-in and sign-up pages to tell people from bots. Cloudflare's own policy applies to that check.

# Control
You can delete cookies in your browser at any time; you will simply be signed out. If this list ever changes, this page and the notice are updated before the change goes live.`,
    'legal.rights.body': `# Who is responsible
Controller of account-holder data: [FILL IN company name, tax ID, address]. Data protection contact (encarregado/DPO): [FILL IN name and email]. For the helper data you enter, you (the contractor) are the controller and Helper Connect is the operator that stores it for you.

# Your rights
You can ask for confirmation that we process your data, access, correction, anonymization, blocking or deletion of unnecessary data, portability, information about who it is shared with, information about consequences of not consenting, and revocation of consent. Use Settings → Privacy center (account holders) or the privacy request button in the helper portal. Each request gets a protocol number and an answer within 15 days. You may also complain to the national authority (ANPD in Brazil).

# Why we process data (legal bases)
Running your account and the features you ask for: performance of a contract. Security, fraud prevention and audit logs: legitimate interest and legal obligation. Legal acceptance records: compliance and defense of rights. Messages to helpers: consent recorded for each helper, revocable at any time.

# Where data goes
Data is processed on Cloudflare's network (United States and other regions where Cloudflare operates), and security emails are sent through the email provider the operator configures. These are processors acting on instructions. International transfer safeguards must be confirmed by counsel: [FILL IN].

# How long we keep it
Messages: 24 hours. Security and admin audit logs: at least 5 years, with personal links removed when an account is deleted. Closed support requests: 2 years. Account data: until you delete the account, which also removes your helpers, schedules, payments and files.

# Children
Helper Connect is for adults (18+). Do not enter data of anyone under 18 unless the law where you operate allows it and you have the required authorization.

# Security incidents
We keep an incident register. If an incident may cause relevant risk or harm, the controller assesses it with legal counsel and notifies the authority and affected people as the law requires (in Brazil, within 3 business days). We never claim that a system is risk-free.`,
  },
  pt: {
    'legal.cookies.body': `# O que usamos
O Helper Connect define exatamente um cookie, chamado hc_session. Ele mantém você conectado. É HttpOnly (scripts não conseguem lê-lo), SameSite=Strict, Secure em HTTPS, e guarda um token aleatório cujo hash fica no servidor. É estritamente necessário, portanto não depende de consentimento, e expira com a sessão.

# O que não usamos
Nenhum cookie de análise, publicidade, fingerprinting ou rastreamento de terceiros. O navegador guarda localmente seu idioma e um sinalizador de "aviso de cookies visto"; nenhum dos dois é enviado a nós.

# Verificação anti-robô opcional
Se o operador ativar o Cloudflare Turnstile, um script de challenges.cloudflare.com é carregado nas páginas de entrada e cadastro para distinguir pessoas de robôs. A política da própria Cloudflare se aplica a essa verificação.

# Controle
Você pode apagar os cookies no navegador a qualquer momento; apenas será desconectado. Se esta lista mudar, esta página e o aviso serão atualizados antes da mudança entrar no ar.`,
    'legal.rights.body': `# Quem é responsável
Controlador dos dados do titular da conta: [PREENCHER razão social, CNPJ/EIN, endereço]. Encarregado de proteção de dados (DPO): [PREENCHER nome e e-mail]. Quanto aos dados de ajudantes que você cadastra, você (o contratante) é o controlador e o Helper Connect é o operador que os armazena por você.

# Seus direitos
Você pode pedir confirmação de que tratamos seus dados, acesso, correção, anonimização, bloqueio ou eliminação de dados desnecessários, portabilidade, informação sobre com quem os compartilhamos, informação sobre as consequências de não consentir e revogação do consentimento. Use Configurações → Central de privacidade (titulares de conta) ou o botão de pedido de privacidade no portal do ajudante. Cada pedido recebe um número de protocolo e resposta em até 15 dias. Você também pode reclamar à autoridade nacional (ANPD, no Brasil).

# Por que tratamos dados (bases legais)
Operar sua conta e os recursos que você pede: execução de contrato. Segurança, prevenção a fraudes e registros de auditoria: legítimo interesse e obrigação legal. Registros de aceite dos documentos legais: cumprimento de obrigação e exercício regular de direitos. Mensagens a ajudantes: consentimento registrado por ajudante, revogável a qualquer momento.

# Para onde vão os dados
Os dados são processados na rede da Cloudflare (Estados Unidos e outras regiões onde ela opera), e os e-mails de segurança saem pelo provedor de e-mail configurado pelo operador. São operadores que seguem instruções. As salvaguardas de transferência internacional devem ser confirmadas por advogado: [PREENCHER].

# Por quanto tempo guardamos
Mensagens: 24 horas. Registros de auditoria de segurança e administração: no mínimo 5 anos, com os vínculos pessoais removidos quando a conta é excluída. Chamados de suporte encerrados: 2 anos. Dados da conta: até você excluí-la, o que também remove ajudantes, agenda, pagamentos e arquivos.

# Crianças e adolescentes
O Helper Connect é para adultos (18+). Não cadastre dados de menores de 18 anos, salvo se a lei onde você atua permitir e você tiver as autorizações exigidas.

# Incidentes de segurança
Mantemos um registro de incidentes. Se um incidente puder causar risco ou dano relevante, o controlador o avalia com assessoria jurídica e comunica a autoridade e os afetados conforme a lei (no Brasil, em até 3 dias úteis). Nunca afirmamos que um sistema é livre de riscos.`,
  },
  es: {
    'legal.cookies.body': `# Qué usamos
Helper Connect define exactamente una cookie, llamada hc_session. Mantiene tu sesión iniciada. Es HttpOnly (los scripts no pueden leerla), SameSite=Strict, Secure en HTTPS, y contiene un token aleatorio cuyo hash se guarda en el servidor. Es estrictamente necesaria, por lo que no requiere consentimiento, y expira con tu sesión.

# Qué no usamos
Ninguna cookie de analítica, publicidad, fingerprinting ni rastreo de terceros. El navegador guarda localmente tu idioma y un indicador de "aviso de cookies visto"; ninguno se nos envía.

# Verificación antibots opcional
Si el operador activa Cloudflare Turnstile, se carga un script de challenges.cloudflare.com en las páginas de acceso y registro para distinguir personas de bots. La política de Cloudflare se aplica a esa verificación.

# Control
Puedes borrar las cookies del navegador en cualquier momento; simplemente se cerrará tu sesión. Si esta lista cambia, esta página y el aviso se actualizan antes de que el cambio entre en vigor.`,
    'legal.rights.body': `# Quién es responsable
Responsable de los datos del titular de la cuenta: [COMPLETAR razón social, identificación fiscal, dirección]. Contacto de protección de datos (encargado/DPO): [COMPLETAR nombre y correo]. Respecto a los datos de ayudantes que ingresas, tú (el contratista) eres el responsable y Helper Connect es el operador que los almacena por ti.

# Tus derechos
Puedes pedir confirmación de que tratamos tus datos, acceso, corrección, anonimización, bloqueo o eliminación de datos innecesarios, portabilidad, información sobre con quién se comparten, información sobre las consecuencias de no consentir y revocación del consentimiento. Usa Configuración → Centro de privacidad (titulares de cuenta) o el botón de solicitud de privacidad en el portal del ayudante. Cada solicitud recibe un número de protocolo y respuesta en un máximo de 15 días. También puedes reclamar ante la autoridad nacional (ANPD en Brasil).

# Por qué tratamos datos (bases legales)
Operar tu cuenta y las funciones que pides: ejecución de un contrato. Seguridad, prevención de fraude y registros de auditoría: interés legítimo y obligación legal. Registros de aceptación de documentos legales: cumplimiento y defensa de derechos. Mensajes a ayudantes: consentimiento registrado por cada ayudante, revocable en cualquier momento.

# Adónde van los datos
Los datos se procesan en la red de Cloudflare (Estados Unidos y otras regiones donde opera), y los correos de seguridad salen por el proveedor de correo que configura el operador. Son encargados que siguen instrucciones. Las garantías de transferencia internacional deben ser confirmadas por un abogado: [COMPLETAR].

# Cuánto tiempo los guardamos
Mensajes: 24 horas. Registros de auditoría de seguridad y administración: al menos 5 años, con los vínculos personales eliminados cuando se borra la cuenta. Solicitudes de soporte cerradas: 2 años. Datos de la cuenta: hasta que la elimines, lo que también borra ayudantes, agenda, pagos y archivos.

# Menores
Helper Connect es para adultos (18+). No ingreses datos de menores de 18 años salvo que la ley donde operas lo permita y tengas las autorizaciones requeridas.

# Incidentes de seguridad
Mantenemos un registro de incidentes. Si un incidente puede causar riesgo o daño relevante, el responsable lo evalúa con asesoría jurídica y notifica a la autoridad y a los afectados según la ley (en Brasil, en un máximo de 3 días hábiles). Nunca afirmamos que un sistema esté libre de riesgos.`,
  },
};
