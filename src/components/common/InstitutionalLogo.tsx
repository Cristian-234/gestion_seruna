import Image from "next/image";
import Link from "next/link";
import insigniaImg from "@/recursos/insignia_excelencia.png";
import { cn } from "@/lib/utils";

interface InstitutionalLogoProps {
  size?: "sm" | "md" | "lg" | "xl";
  showText?: boolean;
  textColorClass?: string;
  className?: string;
  href?: string;
}

export function InstitutionalLogo({
  size = "md",
  showText = true,
  textColorClass = "text-foreground",
  className,
  href = "/",
}: InstitutionalLogoProps) {
  const dimensionMap = {
    sm: { img: 28, text: "text-base", sub: "text-[10px]" },
    md: { img: 36, text: "text-lg", sub: "text-[11px]" },
    lg: { img: 48, text: "text-xl", sub: "text-xs" },
    xl: { img: 64, text: "text-2xl", sub: "text-sm" },
  };

  const current = dimensionMap[size];

  const content = (
    <div className={cn("inline-flex items-center gap-2.5 group", className)}>
      <div className="relative shrink-0 transition-transform duration-300 group-hover:scale-105 drop-shadow-md">
        <Image
          src={insigniaImg}
          alt="Insignia Institucional Excelencia Seruna"
          width={current.img}
          height={Math.round(current.img * 1.35)}
          className="object-contain"
          priority
        />
      </div>
      {showText && (
        <div className="flex flex-col leading-tight">
          <span className={cn("font-bold tracking-tight transition-colors", current.text, textColorClass)}>
            Excelencia <span className="text-accent drop-shadow-sm">Seruna</span>
          </span>
          <span className={cn("font-medium tracking-wider uppercase text-muted-foreground/80", current.sub)}>
            Colegio y Academia
          </span>
        </div>
      )}
    </div>
  );

  if (href) {
    return <Link href={href} className="inline-block">{content}</Link>;
  }

  return content;
}
