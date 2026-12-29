# Envía correos transaccionales HTML y texto plano con diseño editorial minimalista.
import asyncio
import html
import smtplib
from email.message import EmailMessage

from app.core.config import settings


# Envía un enlace de un solo uso para verificar el correo.
async def send_verification_email(email: str, username: str, token: str) -> None:
    link = f"{settings.FRONTEND_URL.rstrip('/')}/pages/auth/verify-email.html?token={token}"
    safe_user = html.escape(username)
    safe_link = html.escape(link, quote=True)

    text_body = (
        f"Hola {username},\n\n"
        f"Verifica tu correo en LectorKami abriendo este enlace (válido por 24 horas):\n\n"
        f"{link}\n\n"
        "Si no creaste esta cuenta, puedes ignorar este mensaje."
    )

    highlight_block = f"""
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:28px 0;">
      <tr>
        <td align="center" style="background-color:#0b0f17;border:1px solid #1e293b;border-radius:12px;padding:22px 16px;">
          <div style="font-size:11px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:#64748b;margin-bottom:8px;">
            Enlace de verificación
          </div>
          <a href="{safe_link}" target="_blank" rel="noopener noreferrer"
             style="display:inline-block;background-color:#10b981;color:#022c22;font-weight:600;font-size:14px;text-decoration:none;padding:12px 22px;border-radius:8px;">
            Verificar mi correo
          </a>
          <div style="margin-top:12px;font-size:12px;color:#94a3b8;word-break:break-all;">
            {safe_link}
          </div>
        </td>
      </tr>
    </table>
    """

    html_body = _render_email_layout(
        preheader="Verifica tu correo electrónico en LectorKami",
        eyebrow="Verificación de cuenta",
        title="Confirma tu correo electrónico",
        greeting=f"Hola, <span style=\"color:#f8fafc;font-weight:600;\">{safe_user}</span>",
        intro="Para confirmar que este correo te pertenece, abre el enlace de verificación:",
        highlight_box=highlight_block,
        footer_note="Si no creaste una cuenta en LectorKami, puedes ignorar este mensaje sin realizar ninguna acción.",
    )

    await _send(email, "Verifica tu correo — LectorKami", text_body, html_body)


# Envía el enlace de restablecimiento de contraseña con diseño sobrio y enlace de respaldo.
async def send_password_reset_email(email: str, username: str, token: str) -> None:
    link = f"{settings.FRONTEND_URL.rstrip('/')}/pages/auth/reset-password.html?token={token}"
    safe_user = html.escape(username)
    safe_link = html.escape(link, quote=True)

    text_body = (
        f"Hola {username},\n\n"
        "Recibimos una solicitud para restablecer tu contraseña en LectorKami.\n"
        f"Usa este enlace (válido por 1 hora):\n\n{link}\n\n"
        "Si no solicitaste este cambio, ignora este correo."
    )

    action_block = f"""
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:30px 0 24px 0;">
      <tr>
        <td align="left">
          <a href="{safe_link}" target="_blank" rel="noopener noreferrer"
             style="display:inline-block;background-color:#10b981;color:#022c22;font-weight:600;font-size:14px;letter-spacing:0.2px;text-decoration:none;padding:13px 26px;border-radius:8px;">
            Restablecer contraseña
          </a>
        </td>
      </tr>
    </table>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b0f17;border:1px solid #1e293b;border-radius:10px;">
      <tr>
        <td style="padding:14px 16px;">
          <p style="margin:0 0 6px 0;font-size:11px;font-weight:600;letter-spacing:0.6px;text-transform:uppercase;color:#64748b;">
            Enlace directo (válido por 1 hora)
          </p>
          <p style="margin:0;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:12px;line-height:1.5;color:#94a3b8;word-break:break-all;">
            {safe_link}
          </p>
        </td>
      </tr>
    </table>
    """

    html_body = _render_email_layout(
        preheader="Solicitud para restablecer tu contraseña en LectorKami",
        eyebrow="Seguridad de la cuenta",
        title="Restablece tu contraseña",
        greeting=f"Hola, <span style=\"color:#f8fafc;font-weight:600;\">{safe_user}</span>",
        intro="Recibimos una solicitud para cambiar la contraseña asociada a tu cuenta. Pulsa el botón de abajo para definir una nueva clave:",
        highlight_box=action_block,
        footer_note="Por seguridad, este enlace caduca en 60 minutos. Si no solicitaste este cambio, ignora este mensaje; tu contraseña actual sigue intacta.",
    )

    await _send(email, "Restablece tu contraseña — LectorKami", text_body, html_body)


# Plantilla HTML minimalista y elegante con estructura tabular compatible con clientes de correo.
def _render_email_layout(
    *,
    preheader: str,
    eyebrow: str,
    title: str,
    greeting: str,
    intro: str,
    highlight_box: str,
    footer_note: str,
) -> str:
    return f"""<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="dark">
  <title>{html.escape(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#070a10;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#cbd5e1;-webkit-font-smoothing:antialiased;">
  <span style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">{html.escape(preheader)}</span>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#070a10;padding:40px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:500px;background-color:#0f1420;border:1px solid #1e293b;border-radius:14px;overflow:hidden;">
          <!-- Barra superior de acento sutil -->
          <tr>
            <td style="height:3px;background:linear-gradient(90deg,#10b981 0%,#059669 100%);font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <!-- Cabecera de marca -->
          <tr>
            <td style="padding:28px 36px 20px 36px;border-bottom:1px solid #182032;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="font-size:18px;font-weight:700;letter-spacing:-0.3px;color:#f8fafc;">
                    Lector<span style="color:#10b981;">Kami</span>
                  </td>
                  <td align="right" style="font-size:11px;font-weight:600;letter-spacing:1.2px;text-transform:uppercase;color:#64748b;">
                    {html.escape(eyebrow)}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Cuerpo principal -->
          <tr>
            <td style="padding:32px 36px;">
              <h1 style="margin:0 0 18px 0;font-size:21px;font-weight:700;letter-spacing:-0.4px;line-height:1.3;color:#f8fafc;">
                {html.escape(title)}
              </h1>
              <p style="margin:0 0 12px 0;font-size:14px;line-height:1.65;color:#94a3b8;">
                {greeting}
              </p>
              <p style="margin:0;font-size:14px;line-height:1.65;color:#94a3b8;">
                {intro}
              </p>
              {highlight_box}
              <p style="margin:24px 0 0 0;padding-top:20px;border-top:1px solid #182032;font-size:12px;line-height:1.6;color:#64748b;">
                {html.escape(footer_note)}
              </p>
            </td>
          </tr>
          <!-- Pie de página -->
          <tr>
            <td style="padding:18px 36px;background-color:#0b0f17;border-top:1px solid #182032;font-size:11px;line-height:1.5;color:#475569;">
              © LectorKami · Notificación automática de seguridad
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""


# Envía el mensaje multiparte vía SMTP en un hilo separado.
async def _send(email: str, subject: str, text_body: str, html_body: str) -> None:
    if not (settings.SMTP_HOST and settings.SMTP_FROM):
        raise RuntimeError("SMTP no está configurado; define SMTP_HOST y SMTP_FROM")

    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = settings.SMTP_FROM
    message["To"] = email
    message.set_content(text_body)
    message.add_alternative(html_body, subtype="html")

    def deliver() -> None:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
            if settings.SMTP_USE_TLS:
                server.starttls()
            if settings.SMTP_USER:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD or "")
            server.send_message(message)

    await asyncio.to_thread(deliver)
