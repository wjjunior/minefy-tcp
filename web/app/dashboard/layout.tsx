import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Dashboard - Minefy TCP',
  description: 'Visualização de geocercas no mapa',
};

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
