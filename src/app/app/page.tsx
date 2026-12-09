import type { Metadata } from "next";
import AppDownload from "@/components/app/AppDownload";

export const metadata: Metadata = {
  title: "Descarga la app · myLand",
  description: "Instala myLand en tu celular o tu compu: se abre en pantalla completa, como una app.",
};

export default function AppPage() {
  return <AppDownload />;
}
