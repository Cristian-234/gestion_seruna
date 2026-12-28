export interface SchoolConfig {
    name: string;
    subName?: string;
    tagline?: string;
    institutionType?: string;
    mainCampus?: string;
    email: string;
    phone: string;
    address: string;
    social: {
        facebook: string;
        tiktok: string;
        whatsapp: string;
    }
}

export const initialConfig: SchoolConfig = {
    name: "Excelencia Académica Seruna",
    subName: "Primaria y secundaria",
    tagline: "Formación escolar en primaria y secundaria",
    institutionType: "Colegio",
    mainCampus: "Juliaca",
    email: "informes@excelenciaseruna.edu.pe",
    phone: "+51 951 123 456",
    address: "Juliaca, Puno, Perú",
    social: {
        facebook: "https://web.facebook.com/profile.php?id=61550259565099",
        tiktok: "https://www.tiktok.com/@serunacolegioyacademia?_r=1&_t=ZS-9CbqEn3J7vc",
        whatsapp: `https://wa.me/51912010441?text=${encodeURIComponent("Hola, deseo más información sobre el colegio.")}`,
    }
};
