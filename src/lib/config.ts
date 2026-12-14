export interface SchoolConfig {
    name: string;
    subName?: string;
    tagline?: string;
    institutionType?: string;
    mainCampus?: string;
    secondaryCampus?: string;
    email: string;
    phone: string;
    address: string;
    social: {
        facebook: string;
        twitter: string;
        instagram: string;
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
        facebook: "https://facebook.com/excelenciaseruna",
        twitter: "https://x.com/excelenciaseruna",
        instagram: "https://instagram.com/excelenciaseruna",
    }
};
