'use client'
import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

export default function QrCode({ value, size = 180 }: { value: string; size?: number }) {
  const [src, setSrc] = useState('')

  useEffect(() => {
    if (!value) return
    QRCode.toDataURL(value, { width: size, margin: 1 })
      .then(setSrc)
      .catch(() => {})
  }, [value, size])

  if (!src) return null
  return (
    <img
      src={src}
      alt="QR Code do pagamento"
      width={size}
      height={size}
      style={{ borderRadius: 8, background: '#fff', padding: 8 }}
    />
  )
}
