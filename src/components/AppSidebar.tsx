'use client';

import * as React from 'react';
import {
  History,
  Users,
  BarChart3,
  Trash2,
  FileText,
  LayoutGrid,
  Truck,
  CheckSquare2,
  ClipboardList,
  Menu,
  Image as ImageIcon,
} from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarGroup,
  SidebarGroupLabel,
  useSidebar,
  SidebarTrigger,
} from '@/components/ui/sidebar';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useUser, useFirestore, useDoc, useMemoFirebase } from '@/firebase';
import { doc } from 'firebase/firestore';
import { cn } from '@/lib/utils';

export function AppSidebar() {
  const db = useFirestore();
  const { user, isUserLoading } = useUser();
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const helperInviteRef = useMemoFirebase(() => {
    if (!db || !user) return null;
    return doc(db, 'invites', user.uid);
  }, [db, user]);

  const { data: helperInvite } = useDoc(helperInviteRef);
  const isHelper = !!helperInvite;

  // Previne erro de hidratação: o estado de autenticação só é conhecido no cliente
  if (!mounted || isUserLoading || !user || user.isAnonymous) return null;

  const navItems = [
    { href: '/', label: 'Painel Principal', icon: LayoutGrid },
    { href: '/inventory-report', label: 'Revisão do inventário', icon: FileText },
    { href: '/order-form', label: 'Controle de Periódicos', icon: CheckSquare2 },
    { href: '/history', label: 'Folha S-28', icon: History },
    { href: '/stats', label: 'Estatísticas', icon: BarChart3 },
    { href: '/order-schedule', label: 'Cronograma de Pedidos', icon: Truck },
    { href: '/magazine-display', label: 'Programação de Exibição', icon: LayoutGrid },
    { href: '/posters', label: 'Cartazes', icon: ImageIcon },
    { href: '/s60', label: 'Lista de Descartes (S-60)', icon: Trash2 },
    { href: '/special-orders', label: 'Pedidos Especiais', icon: ClipboardList },
    { href: '/helpers', label: 'Ajudantes', icon: Users, hideIfHelper: true },
  ];

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border bg-white">
      <SidebarHeader className="h-[64px] shrink-0 flex items-center px-4 border-b border-sidebar-border/50 group-data-[collapsible=icon]:justify-center overflow-hidden">
        <div className="flex items-center gap-3 group-data-[collapsible=icon]:hidden w-full">
          <SidebarTrigger className="h-9 w-9 rounded-lg hover:bg-primary/5 text-primary border border-primary/10 shrink-0">
            <Menu className="h-5 w-5" />
          </SidebarTrigger>
          
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="rounded-xl overflow-hidden w-[36px] h-[36px] sm:w-[38px] sm:h-[38px] border border-primary/10 shadow-sm shrink-0">
              <Image 
                src="/icon.png" 
                alt="Logo" 
                width={38} 
                height={38} 
                className="object-cover w-full h-full" 
                unoptimized 
              />
            </div>
            <div className="flex flex-col justify-center text-left overflow-hidden shrink-0">
              <h1 className="text-sm sm:text-lg font-black tracking-tight text-foreground uppercase font-headline leading-none truncate">
                S-28 Digital
              </h1>
              <p className="text-[8px] text-muted-foreground font-black uppercase tracking-widest mt-0.5 leading-none truncate">
                Gestão inteligente
              </p>
            </div>
          </div>
        </div>

        <div className="hidden group-data-[collapsible=icon]:block">
          <SidebarTrigger className="h-9 w-9 rounded-lg hover:bg-primary/5 text-primary border border-primary/10">
            <Menu className="h-5 w-5" />
          </SidebarTrigger>
        </div>
      </SidebarHeader>
      
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="group-data-[collapsible=icon]:hidden font-black uppercase text-[9px] tracking-widest text-muted-foreground/60">
            Navegação Principal
          </SidebarGroupLabel>
          <SidebarMenu>
            {navItems.map((item) => {
              if (item.hideIfHelper && isHelper) return null;
              
              const isActive = pathname === item.href;
              
              return (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton 
                    asChild 
                    isActive={isActive} 
                    tooltip={item.label}
                    onClick={() => setOpenMobile(false)}
                    className={cn(
                      "font-bold uppercase text-[10px] tracking-wider transition-all duration-200 h-10",
                      isActive ? "bg-primary/10 text-primary-foreground" : "hover:bg-sidebar-accent"
                    )}
                  >
                    <Link href={item.href}>
                      <item.icon className={cn("h-4 w-4 shrink-0", isActive && "text-primary")} />
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-4 border-t border-sidebar-border group-data-[collapsible=icon]:hidden">
        <div className="flex flex-col gap-1 text-center">
          <p className="text-[8px] font-black text-muted-foreground/40 uppercase tracking-tighter">S-28-T DIGITAL</p>
          <p className="text-[7px] font-bold text-muted-foreground/30 uppercase tracking-widest">v2.26.0</p>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
