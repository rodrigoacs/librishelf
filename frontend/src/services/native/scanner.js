import {
  CapacitorBarcodeScanner,
  CapacitorBarcodeScannerCameraDirection,
  CapacitorBarcodeScannerTypeHint
} from '@capacitor/barcode-scanner'
import { isbnFromBarcode } from '../barcode.js'

// "Cancelou" chega como erro com este código (Android e iOS)
//   https://capacitorjs.com/docs/apis/barcode-scanner
const CANCELLED = 'OS-PLUG-BARC-0006'

/** Leitor da câmera do sistema. → { isbn } | { cancelled: true } | { notIsbn: true } */
export async function scanIsbn(instructions) {
  try {
    const { ScanResult } = await CapacitorBarcodeScanner.scanBarcode({
      hint: CapacitorBarcodeScannerTypeHint.EAN_13,
      cameraDirection: CapacitorBarcodeScannerCameraDirection.BACK,
      scanInstructions: instructions
    })
    const isbn = isbnFromBarcode(ScanResult)
    return isbn ? { isbn } : { notIsbn: true }
  } catch (error) {
    if (error?.code === CANCELLED || /cancel/i.test(error?.message ?? '')) return { cancelled: true }
    throw error
  }
}
