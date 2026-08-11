'use client';
import { useEffect } from 'react';
import { useRouter } from "next/navigation";
// Redirecionamento movido para o Header modal. Página obsoleta.
export default function ProfilePage() {
  const router = useRouter();
  useEffect(() => { router.replace('/'); }, [router]);
  return null;
}
