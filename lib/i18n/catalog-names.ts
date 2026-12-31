import type { Locale } from "./index";

const categoriesAm: Record<string, string> = {
	"art & design": "ስነ-ጥበብ እና ዲዛይን",
	automotive: "የመኪና አገልግሎቶች",
	"domestic help": "የቤት እገዛ",
	logistics: "የማጓጓዣ አገልግሎቶች",
	maintenance: "ጥገና",
	technical: "ቴክኒካዊ አገልግሎቶች",
};

const subcategoriesAm: Record<string, string> = {
	"calligraphy": "ካሊግራፊ",
	"custom artwork": "ብጁ የስነ-ጥበብ ሥራ",
	"decorative art": "የማስዋቢያ ስነ-ጥበብ",
	"digital art": "ዲጂታል ስነ-ጥበብ",
	"drawing": "ስዕል",
	"illustration": "ማብራሪያ ስዕል",
	"interior wall design": "የውስጥ ግድግዳ ዲዛይን",
	"painting": "ቀለም መቀባት",
	"portraits": "የሰው ምስል ስዕል",
	"sculpture": "ቅርጻቅርጽ",
	"wall murals": "የግድግዳ ሥዕሎች",
	"auto mechanic": "የመኪና ጥገና",
	"car wash & detailing": "የመኪና ማጠቢያ እና ማስዋብ",
	"smart auto road side service": "የመንገድ ዳር የመኪና እርዳታ",
	"babysitting": "የሕፃናት እንክብካቤ",
	"catering": "የምግብ አቅርቦት",
	"chef": "ምግብ አብሳይ",
	"cleaning service": "የጽዳት አገልግሎት",
	"cooking service": "የምግብ ማብሰያ አገልግሎት",
	"decor": "ማስዋብ",
	"deep cleaning": "ጥልቅ ጽዳት",
	"elderly care": "የአረጋውያን እንክብካቤ",
	"housemaid": "የቤት ሰራተኛ",
	"laundry service": "የልብስ ማጠቢያ አገልግሎት",
	"makeup": "ሜካፕ",
	"tutoring": "የግል ትምህርት",
	"waiters": "አስተናጋጅ",
	"delivery rider": "የማድረሻ አገልግሎት",
	"driver for hire": "ተከራይ ሹፌር",
	"furniture moving": "የቤት እቃ ማጓጓዝ",
	"home equipment packing and moving": "የቤት እቃዎችን ማሸግ እና ማጓጓዝ",
	"ac repair & service": "የአየር ማቀዝቀዣ ጥገና",
	"appliance repair": "የቤት መሣሪያ ጥገና",
	"carpenter": "አናጢ",
	"electrician": "የኤሌክትሪክ ባለሙያ",
	"furniture": "የቤት ዕቃዎች",
	"general handyman": "አጠቃላይ የቤት ጥገና",
	"generater setup": "ጄኔሬተር ማቀናበር",
	"plumber": "የቧንቧ ባለሙያ",
	"water tank & pump service": "የውሃ ታንክ እና ፓምፕ አገልግሎት",
	"aluminium work": "የአሉሚኒየም ሥራ",
	"cctv installation": "የCCTV መጫኛ",
	"ev service": "የኤሌክትሪክ መኪና አገልግሎት",
	"intercom installation": "ኢንተርኮም መጫኛ",
	"it support": "የአይቲ ድጋፍ",
	"solar installation": "የሶላር መጫኛ",
	"welding (ብየዳ)": "ብየዳ",
	"wifi & network setup": "የWiFi እና ኔትወርክ ማቀናበር",
};

function localizeName(
	name: string,
	locale: Locale,
	translations: Record<string, string>,
): string {
	const trimmed = name.trim();
	if (locale !== "am") return trimmed;
	const key = trimmed.toLowerCase();
	return Object.prototype.hasOwnProperty.call(translations, key)
		? translations[key]
		: trimmed;
}

export function localizeCategoryName(name: string, locale: Locale): string {
	return localizeName(name, locale, categoriesAm);
}

export function localizeSubCategoryName(name: string, locale: Locale): string {
	return localizeName(name, locale, subcategoriesAm);
}
