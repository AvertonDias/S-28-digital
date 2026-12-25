import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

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
  await Share.share({ title: fileName, url: written.uri });
}
