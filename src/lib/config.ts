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
    name: "Excelencia Seruna",
    subName: "Colegio y Academia",
    tagline: "Formando líderes con excelencia académica escolar y preuniversitaria",
    institutionType: "Colegio y Academia",
    mainCampus: "Juliaca",
    secondaryCampus: "Puno",
    email: "informes@excelenciaseruna.edu.pe",
    phone: "+51 951 123 456",
    address: "Sede Principal: Juliaca | Sede Secundaria: Puno, Perú",
    social: {
        facebook: "https://facebook.com/excelenciaseruna",
        twitter: "https://x.com/excelenciaseruna",
        instagram: "https://instagram.com/excelenciaseruna",
    }
};
