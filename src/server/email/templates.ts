import "server-only"
import { formatPrice, formatPricePrecise } from "@/lib/format"

/**
 * Branded, table-based email templates that render well in Gmail, Outlook and
 * Apple Mail. Every template returns subject, html and a plain-text fallback.
 */

const esc = (v: unknown) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)

type Ctx = { siteName: string; siteUrl: string; supportEmail: string }

function layout(ctx: Ctx, opts: { preheader: string; heading: string; body: string; cta?: { label: string; href: string } }) {
  const cta = opts.cta
    ? `<tr><td style="padding:8px 0 28px"><a href="${esc(opts.cta.href)}" style="display:inline-block;background:#1b1a18;color:#faf8f4;text-decoration:none;font:500 14px/1 Helvetica,Arial,sans-serif;letter-spacing:.04em;padding:15px 28px;border-radius:2px">${esc(opts.cta.label)}</a></td></tr>`
    : ""
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta charset="utf-8"><title>${esc(opts.heading)}</title></head>
<body style="margin:0;padding:0;background:#f1eee8">
<span style="display:none!important;opacity:0;color:transparent;height:0;width:0;overflow:hidden">${esc(opts.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1eee8"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fbfaf7;border:1px solid #e4dfd5">
<tr><td style="padding:28px 36px;border-bottom:1px solid #e4dfd5;font:500 22px/1 Georgia,'Times New Roman',serif;color:#1b1a18;letter-spacing:.01em">${esc(ctx.siteName)}</td></tr>
<tr><td style="padding:36px 36px 8px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
<tr><td style="font:400 28px/1.25 Georgia,'Times New Roman',serif;color:#1b1a18;padding-bottom:18px">${esc(opts.heading)}</td></tr>
<tr><td style="font:400 15px/1.65 Helvetica,Arial,sans-serif;color:#3d3a35;padding-bottom:20px">${opts.body}</td></tr>
${cta}
</table></td></tr>
<tr><td style="padding:22px 36px 30px;border-top:1px solid #e4dfd5;font:400 12px/1.6 Helvetica,Arial,sans-serif;color:#6f6a62">
Questions? Reply to this email or write to <a href="mailto:${esc(ctx.supportEmail)}" style="color:#1b1a18">${esc(ctx.supportEmail)}</a>.<br>
<a href="${esc(ctx.siteUrl)}" style="color:#6f6a62">${esc(ctx.siteUrl.replace(/^https?:\/\//, ""))}</a>
</td></tr></table></td></tr></table></body></html>`
}

type OrderEmailData = {
  orderNumber: string
  customerName: string
  orderUrl: string
  items: { title: string; quantity: number; unitPricePaise: number; imageUrl?: string | null }[]
  subtotalPaise: number
  discountPaise: number
  shippingPaise: number
  codFeePaise: number
  taxPaise: number
  totalPaise: number
  pricesIncludeTax: boolean
  paymentMethodLabel: string
  shippingAddress: string
  estimatedDelivery?: string | null
}

function orderTable(d: OrderEmailData) {
  const rows = d.items
    .map(
      (i) => `<tr>
<td style="padding:12px 0;border-bottom:1px solid #e4dfd5;width:64px">${i.imageUrl ? `<img src="${esc(i.imageUrl)}" width="56" height="56" alt="" style="display:block;object-fit:cover;background:#f1eee8">` : ""}</td>
<td style="padding:12px 12px;border-bottom:1px solid #e4dfd5;font:400 14px/1.4 Helvetica,Arial,sans-serif;color:#1b1a18">${esc(i.title)}<br><span style="color:#6f6a62;font-size:12px">Qty ${i.quantity}</span></td>
<td align="right" style="padding:12px 0;border-bottom:1px solid #e4dfd5;font:400 14px Helvetica,Arial,sans-serif;color:#1b1a18;white-space:nowrap">${formatPrice(i.unitPricePaise * i.quantity)}</td></tr>`
    )
    .join("")
  const line = (label: string, value: string, strong = false) =>
    `<tr><td colspan="2" style="padding:4px 0;font:${strong ? 600 : 400} 14px Helvetica,Arial,sans-serif;color:#3d3a35">${label}</td><td align="right" style="padding:4px 0;font:${strong ? 600 : 400} 14px Helvetica,Arial,sans-serif;color:#1b1a18">${value}</td></tr>`
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px">${rows}
${line("Subtotal", formatPrice(d.subtotalPaise))}
${d.discountPaise ? line("Discount", `− ${formatPrice(d.discountPaise)}`) : ""}
${line("Shipping", d.shippingPaise ? formatPrice(d.shippingPaise) : "Free")}
${d.codFeePaise ? line("Cash on delivery fee", formatPrice(d.codFeePaise)) : ""}
${line(d.pricesIncludeTax ? "Includes GST" : "GST", formatPricePrecise(d.taxPaise))}
${line("Total", formatPrice(d.totalPaise), true)}
</table>
<p style="margin:0 0 6px;color:#6f6a62;font-size:13px">Payment: ${esc(d.paymentMethodLabel)}</p>
<p style="margin:0 0 6px;color:#6f6a62;font-size:13px">Shipping to: ${esc(d.shippingAddress)}</p>
${d.estimatedDelivery ? `<p style="margin:0;color:#6f6a62;font-size:13px">Estimated delivery: ${esc(d.estimatedDelivery)}</p>` : ""}`
}

export type EmailTemplates = {
  welcome: { name: string }
  order_confirmation: OrderEmailData & { paid: boolean }
  order_shipped: { orderNumber: string; customerName: string; orderUrl: string; courier?: string | null; trackingNumber?: string | null; trackingUrl?: string | null }
  order_delivered: { orderNumber: string; customerName: string; orderUrl: string; reviewUrl: string }
  order_cancelled: { orderNumber: string; customerName: string; orderUrl: string; reason?: string | null; refundExpected: boolean }
  refund_initiated: { orderNumber: string; customerName: string; amountPaise: number; orderUrl: string }
  refund_completed: { orderNumber: string; customerName: string; amountPaise: number; orderUrl: string }
  payment_failed: { orderNumber: string; customerName: string; retryUrl: string; expiresAt: string }
  admin_new_order: { orderNumber: string; totalPaise: number; customerName: string; itemCount: number; adminUrl: string; paymentMethodLabel: string }
  admin_low_stock: { items: { title: string; stock: number }[]; adminUrl: string }
  inquiry_received: { name: string; subject: string }
  advisory_received: { name: string }
  advisory_response: { name: string; message: string; requestUrl: string; recommendations: { title: string; url: string; pricePaise: number }[] }
  support_reply: { name: string; subject: string; message: string; ticketUrl: string }
  newsletter: { subject: string; html: string; unsubscribeUrl: string }
}

export type TemplateName = keyof EmailTemplates

export function renderEmail<T extends TemplateName>(template: T, data: EmailTemplates[T], ctx: Ctx): { subject: string; html: string; text: string } {
  const d = data as Record<string, unknown> & EmailTemplates[TemplateName]
  switch (template) {
    case "welcome": {
      const v = d as EmailTemplates["welcome"]
      return {
        subject: `Welcome to ${ctx.siteName}`,
        html: layout(ctx, {
          preheader: "Your account is ready.",
          heading: `Welcome, ${v.name}`,
          body: `<p style="margin:0 0 14px">Thank you for joining ${esc(ctx.siteName)}. You can now save works to your wishlist, track orders and check out faster.</p><p style="margin:0">Every original we sell ships with a certificate of authenticity and full transit insurance.</p>`,
          cta: { label: "Start exploring", href: `${ctx.siteUrl}/art` },
        }),
        text: `Welcome to ${ctx.siteName}, ${v.name}. Start exploring: ${ctx.siteUrl}/art`,
      }
    }
    case "order_confirmation": {
      const v = d as EmailTemplates["order_confirmation"]
      return {
        subject: v.paid ? `Order ${v.orderNumber} confirmed — payment received` : `Order ${v.orderNumber} confirmed`,
        html: layout(ctx, {
          preheader: `Thank you for your order ${v.orderNumber}.`,
          heading: "Thank you for your order",
          body: `<p style="margin:0 0 14px">Hi ${esc(v.customerName)}, ${v.paid ? "we've received your payment and" : "we've received your order and"} we are preparing your artwork. Order <strong>${esc(v.orderNumber)}</strong>.</p>${orderTable(v)}`,
          cta: { label: "View your order", href: v.orderUrl },
        }),
        text: `Order ${v.orderNumber} confirmed. Total ${formatPrice(v.totalPaise)}. View: ${v.orderUrl}`,
      }
    }
    case "order_shipped": {
      const v = d as EmailTemplates["order_shipped"]
      const tracking = v.trackingNumber ? `<p style="margin:0 0 6px">${esc(v.courier ?? "Courier")} tracking number: <strong>${esc(v.trackingNumber)}</strong></p>` : ""
      return {
        subject: `Your artwork is on its way — ${v.orderNumber}`,
        html: layout(ctx, {
          preheader: "Your order has shipped.",
          heading: "Your artwork has shipped",
          body: `<p style="margin:0 0 14px">Hi ${esc(v.customerName)}, order <strong>${esc(v.orderNumber)}</strong> has left the studio, packed and fully insured.</p>${tracking}`,
          cta: { label: v.trackingUrl ? "Track shipment" : "View order", href: v.trackingUrl ?? v.orderUrl },
        }),
        text: `Order ${v.orderNumber} shipped. ${v.trackingNumber ? `Tracking: ${v.trackingNumber}` : ""} ${v.trackingUrl ?? v.orderUrl}`,
      }
    }
    case "order_delivered": {
      const v = d as EmailTemplates["order_delivered"]
      return {
        subject: `Delivered — ${v.orderNumber}`,
        html: layout(ctx, {
          preheader: "We hope you love it.",
          heading: "Your artwork has arrived",
          body: `<p style="margin:0 0 14px">Hi ${esc(v.customerName)}, order <strong>${esc(v.orderNumber)}</strong> has been delivered. Please inspect it soon — if anything is wrong, reply within 48 hours and we'll make it right.</p><p style="margin:0">We'd love to hear what you think.</p>`,
          cta: { label: "Write a review", href: v.reviewUrl },
        }),
        text: `Order ${v.orderNumber} delivered. Review: ${v.reviewUrl}`,
      }
    }
    case "order_cancelled": {
      const v = d as EmailTemplates["order_cancelled"]
      return {
        subject: `Order ${v.orderNumber} cancelled`,
        html: layout(ctx, {
          preheader: "Your order has been cancelled.",
          heading: "Your order was cancelled",
          body: `<p style="margin:0 0 14px">Hi ${esc(v.customerName)}, order <strong>${esc(v.orderNumber)}</strong> has been cancelled${v.reason ? `: ${esc(v.reason)}` : "."}</p>${v.refundExpected ? `<p style="margin:0">Your refund will be initiated to the original payment method, and we'll email you when it is processed.</p>` : ""}`,
          cta: { label: "View order", href: v.orderUrl },
        }),
        text: `Order ${v.orderNumber} cancelled. ${v.orderUrl}`,
      }
    }
    case "refund_initiated":
    case "refund_completed": {
      const v = d as EmailTemplates["refund_initiated"]
      const done = template === "refund_completed"
      return {
        subject: done ? `Refund processed — ${v.orderNumber}` : `Refund initiated — ${v.orderNumber}`,
        html: layout(ctx, {
          preheader: `${formatPrice(v.amountPaise)} refund ${done ? "processed" : "initiated"}.`,
          heading: done ? "Your refund has been processed" : "We've initiated your refund",
          body: `<p style="margin:0">Hi ${esc(v.customerName)}, a refund of <strong>${formatPricePrecise(v.amountPaise)}</strong> for order ${esc(v.orderNumber)} has been ${done ? "processed. It usually reflects within 5–7 working days, depending on your bank." : "initiated to your original payment method."}</p>`,
          cta: { label: "View order", href: v.orderUrl },
        }),
        text: `Refund ${done ? "processed" : "initiated"}: ${formatPricePrecise(v.amountPaise)} for ${v.orderNumber}.`,
      }
    }
    case "payment_failed": {
      const v = d as EmailTemplates["payment_failed"]
      return {
        subject: `Payment not completed — ${v.orderNumber}`,
        html: layout(ctx, {
          preheader: "Your artwork is reserved for a little longer.",
          heading: "Your payment didn't go through",
          body: `<p style="margin:0">Hi ${esc(v.customerName)}, we couldn't complete payment for order <strong>${esc(v.orderNumber)}</strong>. Your artwork is reserved until ${esc(v.expiresAt)} — you can try again with any method.</p>`,
          cta: { label: "Complete payment", href: v.retryUrl },
        }),
        text: `Payment failed for ${v.orderNumber}. Retry: ${v.retryUrl}`,
      }
    }
    case "admin_new_order": {
      const v = d as EmailTemplates["admin_new_order"]
      return {
        subject: `New order ${v.orderNumber} — ${formatPrice(v.totalPaise)}`,
        html: layout(ctx, { preheader: `${v.customerName} placed an order.`, heading: `New order ${v.orderNumber}`, body: `<p style="margin:0">${esc(v.customerName)} ordered ${v.itemCount} item${v.itemCount === 1 ? "" : "s"} for <strong>${formatPrice(v.totalPaise)}</strong> (${esc(v.paymentMethodLabel)}).</p>`, cta: { label: "Open in admin", href: v.adminUrl } }),
        text: `New order ${v.orderNumber} ${formatPrice(v.totalPaise)} ${v.adminUrl}`,
      }
    }
    case "admin_low_stock": {
      const v = d as EmailTemplates["admin_low_stock"]
      return {
        subject: `Low stock: ${v.items.length} artwork${v.items.length === 1 ? "" : "s"}`,
        html: layout(ctx, { preheader: "Some editions are running low.", heading: "Low stock alert", body: `<ul style="margin:0;padding-left:18px">${v.items.map((i) => `<li>${esc(i.title)} — ${i.stock} left</li>`).join("")}</ul>`, cta: { label: "Review inventory", href: v.adminUrl } }),
        text: v.items.map((i) => `${i.title}: ${i.stock} left`).join("\n"),
      }
    }
    case "inquiry_received": {
      const v = d as EmailTemplates["inquiry_received"]
      return {
        subject: "We've received your message",
        html: layout(ctx, { preheader: "We'll reply within one working day.", heading: `Thank you, ${v.name}`, body: `<p style="margin:0">We've received your message (“${esc(v.subject)}”). A member of our team will reply within one working day.</p>` }),
        text: `Thank you, ${v.name}. We'll reply within one working day.`,
      }
    }
    case "advisory_received": {
      const v = d as EmailTemplates["advisory_received"]
      return {
        subject: "Your art advisory request",
        html: layout(ctx, { preheader: "An advisor will be in touch.", heading: `Thank you, ${v.name}`, body: `<p style="margin:0">An art advisor will review your space and preferences and send a personal shortlist, usually within two working days.</p>` }),
        text: `Thank you, ${v.name}. An advisor will be in touch within two working days.`,
      }
    }
    case "advisory_response": {
      const v = d as EmailTemplates["advisory_response"]
      const recs = v.recommendations
        .map((r) => `<tr><td style="padding:8px 0;border-bottom:1px solid #e4dfd5"><a href="${esc(r.url)}" style="color:#1b1a18;font-weight:600">${esc(r.title)}</a><br><span style="color:#6f6a62;font-size:13px">${formatPrice(r.pricePaise)}</span></td></tr>`)
        .join("")
      return {
        subject: "Your personal art shortlist",
        html: layout(ctx, { preheader: "Your advisor has replied.", heading: `Hi ${v.name}, your shortlist is ready`, body: `<p style="margin:0 0 14px;white-space:pre-line">${esc(v.message)}</p>${recs ? `<table role="presentation" width="100%">${recs}</table>` : ""}`, cta: { label: "View your shortlist", href: v.requestUrl } }),
        text: `${v.message}\n${v.recommendations.map((r) => `${r.title} — ${r.url}`).join("\n")}`,
      }
    }
    case "support_reply": {
      const v = d as EmailTemplates["support_reply"]
      return {
        subject: `Re: ${v.subject}`,
        html: layout(ctx, { preheader: "Our team has replied.", heading: "We've replied to your request", body: `<p style="margin:0 0 14px">Hi ${esc(v.name)},</p><p style="margin:0;white-space:pre-line;padding:14px;background:#f1eee8">${esc(v.message)}</p>`, cta: { label: "View conversation", href: v.ticketUrl } }),
        text: `${v.message}\n${v.ticketUrl}`,
      }
    }
    case "newsletter": {
      const v = d as EmailTemplates["newsletter"]
      return {
        subject: v.subject,
        html: layout(ctx, { preheader: v.subject, heading: v.subject, body: `${v.html}<p style="margin:24px 0 0;font-size:12px;color:#6f6a62"><a href="${esc(v.unsubscribeUrl)}" style="color:#6f6a62">Unsubscribe</a></p>` }),
        text: `${v.subject}\n\nUnsubscribe: ${v.unsubscribeUrl}`,
      }
    }
  }
  throw new Error(`Unknown email template ${String(template)}`)
}
