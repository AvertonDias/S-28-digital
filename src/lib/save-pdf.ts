import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { FileOpener } from '@capacitor-community/file-opener';

export async function savePdf(pdf: any, fileName: string) {
  if (!Capacitor.isNativePlatform()) {
    pdf.save(fileName);
    return;
  }
  const dataUri: string = pdf.output('datauristring');
  const base64 = dataUri.split(',')[1];
  const written = await Filesystem.writeFile({
    path: fileName,
    data: base64,
    directory: Directory.Documents,
    recursive: true,
  });
  const abrir = window.confirm('PDF pronto. Toque em OK para abrir ou em Cancelar para compartilhar.');
  if (abrir) {
    try {
      await FileOpener.open({ filePath: written.uri, contentType: 'application/pdf' });
      return;
    } catch {
      // Se abrir falhar, cai para compartilhar.
    }
  }
  await Share.share({ title: fileName, url: written.uri });
}
