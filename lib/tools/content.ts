import { PUBLISHED_PRICES as P } from "@/lib/tools/calculate";
import type { ToolDefinition, ToolField, ToolLocale, ToolSourceId } from "@/lib/tools/types";

const HOUSEMAID = "/services/domestic-help/housemaid";
const NANNY = "/services/domestic-help/babysitting";
const CLEANING = "/services/domestic-help/cleaning-service";
const SOFA = "/services/domestic-help/sofa-and-carpet-cleaning";
const MOVING = "/services/logistics/furniture-moving";
const MAINTENANCE = "/services/maintenance";

function etb(id: string, label: string, value: number, help?: string): ToolField {
	return { id, type: "number", label, value, min: 0, max: 1_000_000, step: 50, unit: "ETB", help };
}

function count(id: string, label: string, value: number, max: number, help?: string, step = 1): ToolField {
	return { id, type: "number", label, value, min: 0, max, step, help };
}

export const TOOL_SOURCES: Record<ToolSourceId, { href: string; en: string; am: string }> = {
	che: {
		href: "https://www.checleans.com/pricing",
		en: `Che Cleaning Services price page: standard visit from ${P.standardVisit.toLocaleString("en")} ETB, deep cleaning from ${P.deepClean.toLocaleString("en")} ETB, move-in or move-out from ${P.moveClean.toLocaleString("en")} ETB, small sofa from ${P.sofaLow.toLocaleString("en")} ETB, carpet from ${P.carpetLow} ETB per m²`,
		am: `የChe Cleaning Services የዋጋ ገጽ፦ መደበኛ ጽዳት ከ${P.standardVisit.toLocaleString("en")} ብር፣ ጥልቅ ጽዳት ከ${P.deepClean.toLocaleString("en")} ብር፣ የመግቢያ ወይም የመውጫ ጽዳት ከ${P.moveClean.toLocaleString("en")} ብር፣ ትንሽ ሶፋ ከ${P.sofaLow.toLocaleString("en")} ብር፣ ምንጣፍ በካሬ ሜትር ከ${P.carpetLow} ብር ጀምሮ`,
	},
	sameclean: {
		href: "https://sameclean.com/pricing.html",
		en: `SameClean price list: sofa from ${P.sofaHigh.toLocaleString("en")} ETB, carpet ${P.carpetLow} ETB per m² with pickup and delivery`,
		am: `የSameClean የዋጋ ዝርዝር፦ ሶፋ ከ${P.sofaHigh.toLocaleString("en")} ብር ጀምሮ፣ ምንጣፍ በካሬ ሜትር ${P.carpetLow} ብር (መውሰድና መመለስን ጨምሮ)`,
	},
	zemenHousemaid: {
		href: HOUSEMAID,
		en: `Zemen Service housemaid listing at ${P.housemaidMonth.toLocaleString("en")} ETB per month. This is one listing, not a market average`,
		am: `በዘመን ሰርቪስ ላይ ያለ አንድ የቤት ሰራተኛ ማስታወቂያ፦ በወር ${P.housemaidMonth.toLocaleString("en")} ብር። ይህ የአንድ ማስታወቂያ ዋጋ እንጂ የገበያ አማካይ አይደለም`,
	},
	zemenCarpet: {
		href: SOFA,
		en: `Zemen Service carpet cleaning listing at ${P.carpetHigh} ETB per m²`,
		am: `በዘመን ሰርቪስ ላይ ያለ የምንጣፍ ጽዳት ማስታወቂያ፦ በካሬ ሜትር ${P.carpetHigh} ብር`,
	},
	zemenIndex: {
		href: "/research/home-service-prices-addis-ababa",
		en: "Zemen Service price index, calculated from live listings",
		am: "ከዘመን ሰርቪስ ወቅታዊ ማስታወቂያዎች የተሰላ የዋጋ መረጃ (በእንግሊዝኛ)",
	},
};

export const TOOLS: ToolDefinition[] = [
	{
		slug: "housemaid-salary-calculator",
		calculator: "salary",
		serviceHref: HOUSEMAID,
		related: ["monthly-domestic-help-cost-calculator", "part-time-vs-full-time-maid", "domestic-worker-interview-checklist"],
		sources: ["zemenHousemaid"],
		en: {
			name: "Housemaid salary calculator",
			title: "Housemaid Salary Calculator for Ethiopia",
			h1: "Housemaid salary calculator",
			description: "Turn a housemaid's monthly, daily or hourly pay into the full cost in birr, with transport, meals and a yearly bonus. Free, in English and Amharic.",
			intro: "Compare pay offers on equal terms. Enter a monthly, daily or hourly rate and the working schedule to see what it means per hour, per month and per year.",
			fields: [
				{
					id: "basis", type: "select", label: "The rate is paid", value: "month",
					options: [{ value: "month", label: "Per month" }, { value: "day", label: "Per day" }, { value: "hour", label: "Per hour" }],
				},
				etb("rate", "Rate", P.housemaidMonth, "Replace this example with the rate you are discussing."),
				count("days", "Working days per week", 6, 7),
				count("hours", "Working hours per day", 8, 24),
				etb("transport", "Transport allowance per month", 0),
				etb("meals", "Meals or other allowances per month", 0),
				count("bonus", "Bonus, in months of pay per year", 0, 3, "For example 1 for an extra month at a holiday.", 0.5),
			],
			method: [
				"A month is counted as 52 ÷ 12 weeks, about 4.33.",
				"Daily and hourly rates are multiplied by the days and hours you enter. Monthly pay is divided by them.",
				"The calculator does not guess a fair wage. Experience, duties, live-in terms and location all change what people agree.",
				"Taxes, pension and agency or platform fees are not included.",
			],
			faqs: [
				{ question: "What is the average housemaid salary in Addis Ababa?", answer: "We do not publish an average because there is not enough reliable data yet. The starting figure in this calculator is one listing on Zemen Service in December 2026. Compare several current listings and agree the duties before settling a rate." },
				{ question: "Is there a minimum wage for housemaids in Ethiopia?", answer: "Ethiopia has no general minimum wage for private employment that we could confirm when this page was checked. Pay is agreed between the household and the worker, so put the amount, schedule and rest days in writing." },
				{ question: "Should live-in and live-out pay be the same?", answer: "Not necessarily. A live-in worker receives housing and meals but is often asked to work longer hours. Enter the real hours for each arrangement and compare the hourly result." },
			],
		},
		am: {
			name: "የቤት ሰራተኛ ደሞዝ ማስያ",
			title: "የቤት ሰራተኛ ደሞዝ ማስያ",
			h1: "የቤት ሰራተኛ ደሞዝ ማስያ",
			description: "የቤት ሰራተኛ የወር፣ የቀን ወይም የሰዓት ክፍያን ከትራንስፖርት፣ ከምግብና ከዓመታዊ ጉርሻ ጋር በብር ያስሉ። በነጻ ይጠቀሙ።",
			intro: "የክፍያ አማራጮችን በእኩል መለኪያ ያወዳድሩ። የወር፣ የቀን ወይም የሰዓት ክፍያውንና የስራ ሰዓቱን ያስገቡ፤ በሰዓት፣ በወርና በዓመት ስንት እንደሚሆን ይመልከቱ።",
			fields: [
				{
					id: "basis", type: "select", label: "ክፍያው የሚከፈለው", value: "month",
					options: [{ value: "month", label: "በወር" }, { value: "day", label: "በቀን" }, { value: "hour", label: "በሰዓት" }],
				},
				etb("rate", "የክፍያ መጠን", P.housemaidMonth, "ይህ ምሳሌ ነው። የሚነጋገሩበትን ክፍያ ያስገቡ።"),
				count("days", "በሳምንት የስራ ቀናት", 6, 7),
				count("hours", "በቀን የስራ ሰዓት", 8, 24),
				etb("transport", "የትራንስፖርት አበል በወር", 0),
				etb("meals", "የምግብ ወይም ሌላ አበል በወር", 0),
				count("bonus", "ዓመታዊ ጉርሻ (በወር ደሞዝ ብዛት)", 0, 3, "ለምሳሌ ለበዓል አንድ ተጨማሪ ወር ከሆነ 1 ያስገቡ።", 0.5),
			],
			method: [
				"አንድ ወር 52 ÷ 12 ሳምንታት (4.33 ገደማ) ተደርጎ ይሰላል።",
				"የቀንና የሰዓት ክፍያ ባስገቡት ቀንና ሰዓት ይባዛል፤ የወር ክፍያ ደግሞ ይካፈላል።",
				"ማስያው ተገቢ ደሞዝ አይገምትም። ልምድ፣ የስራ ዓይነት፣ አዳሪ ወይም ተመላላሽ መሆንና አካባቢ ክፍያን ይለውጣሉ።",
				"ግብር፣ ጡረታና የደላላ ወይም የመድረክ ክፍያ አልተካተቱም።",
			],
			faqs: [
				{ question: "በአዲስ አበባ የቤት ሰራተኛ አማካይ ደሞዝ ስንት ነው?", answer: "እስካሁን በቂ አስተማማኝ መረጃ ስለሌለ አማካይ ዋጋ አናወጣም። በማስያው ላይ ያለው መነሻ ዋጋ በታኅሣሥ 2019 ዓ.ም. በዘመን ሰርቪስ ላይ የነበረ የአንድ ማስታወቂያ ዋጋ ነው። ብዙ ማስታወቂያዎችን አወዳድረው ስራውን በግልጽ ከተስማሙ በኋላ ክፍያውን ይወስኑ።" },
				{ question: "አዳሪና ተመላላሽ ሰራተኛ እኩል ይከፈላቸዋል?", answer: "የግድ አይደለም። አዳሪ ሰራተኛ መኖሪያና ምግብ ታገኛለች፤ ነገር ግን ብዙ ጊዜ ረጅም ሰዓት ትሰራለች። ትክክለኛውን የስራ ሰዓት አስገብተው የሰዓት ክፍያውን ያወዳድሩ።" },
			],
		},
	},
	{
		slug: "home-cleaning-cost-calculator",
		calculator: "cleaning",
		serviceHref: CLEANING,
		related: ["sofa-cleaning-cost-calculator", "carpet-cleaning-cost-calculator", "part-time-vs-full-time-maid"],
		sources: ["che"],
		en: {
			name: "Home cleaning cost calculator",
			title: "Home Cleaning Cost Calculator, Addis Ababa",
			h1: "Home cleaning cost calculator for Addis Ababa",
			description: "Estimate the cost of standard, deep or move-out home cleaning in Addis Ababa in birr, per visit and per month, from published local prices.",
			intro: "Start from a published local price or type in a quote you have received, then add supplies, transport and the number of visits.",
			fields: [
				{
					id: "type", type: "select", label: "Type of cleaning", value: "standard",
					options: [{ value: "standard", label: "Standard cleaning" }, { value: "deep", label: "Deep cleaning" }, { value: "move", label: "Move-in or move-out" }],
				},
				etb("quote", "Your own quote per visit", 0, "Leave at 0 to use the published starting price."),
				count("visits", "Visits per month", 1, 31),
				etb("supplies", "Cleaning supplies per visit", 0, "Enter 0 if the cleaner brings them."),
				etb("transport", "Transport per visit", 0),
			],
			method: [
				`Published starting prices: ${P.standardVisit.toLocaleString("en")} ETB for a standard visit, ${P.deepClean.toLocaleString("en")} ETB for deep cleaning and ${P.moveClean.toLocaleString("en")} ETB for a move-in or move-out clean.`,
				"These are “from” prices from one company. Larger or dirtier homes cost more, so treat the result as a minimum.",
				"We do not add a made-up charge per room. Ask for a quote based on your home's size and condition.",
			],
			faqs: [
				{ question: "How much does house cleaning cost in Addis Ababa?", answer: `One Addis Ababa company publishes standard home cleaning from ${P.standardVisit.toLocaleString("en")} ETB per visit (checked 20 December 2026). The final price depends on home size, condition and what is included.` },
				{ question: "What is the difference between standard and deep cleaning?", answer: "Standard cleaning covers floors, dusting, kitchens and bathrooms. Deep cleaning adds built-up grease, behind and under furniture, and other areas that regular visits skip. Confirm the task list with the provider." },
				{ question: "Is it cheaper to book regular cleaning?", answer: "Some companies lower the price per visit for weekly or fortnightly plans. Enter the discounted quote here and compare the monthly total." },
			],
		},
		am: {
			name: "የቤት ጽዳት ዋጋ ማስያ",
			title: "የቤት ጽዳት ዋጋ ማስያ በአዲስ አበባ",
			h1: "የቤት ጽዳት ዋጋ ማስያ በአዲስ አበባ",
			description: "በአዲስ አበባ የመደበኛ፣ የጥልቅ ወይም የቤት መልቀቂያ ጽዳት ዋጋን በአንድ ጊዜና በወር በብር ያስሉ።",
			intro: "ከታተመ የአካባቢ ዋጋ ይጀምሩ ወይም የተነገረዎትን ዋጋ ያስገቡ፤ ከዚያ የጽዳት ዕቃ፣ ትራንስፖርትና የጉብኝት ብዛት ይጨምሩ።",
			fields: [
				{
					id: "type", type: "select", label: "የጽዳት ዓይነት", value: "standard",
					options: [{ value: "standard", label: "መደበኛ ጽዳት" }, { value: "deep", label: "ጥልቅ ጽዳት" }, { value: "move", label: "የመግቢያ ወይም የመውጫ ጽዳት" }],
				},
				etb("quote", "የተነገረዎት ዋጋ በአንድ ጊዜ", 0, "የታተመውን መነሻ ዋጋ ለመጠቀም 0 ይተዉት።"),
				count("visits", "በወር የጉብኝት ብዛት", 1, 31),
				etb("supplies", "የጽዳት ዕቃ በአንድ ጊዜ", 0, "አጽጂው የሚያመጣ ከሆነ 0 ያስገቡ።"),
				etb("transport", "ትራንስፖርት በአንድ ጊዜ", 0),
			],
			method: [
				`የታተሙ መነሻ ዋጋዎች፦ መደበኛ ${P.standardVisit.toLocaleString("en")} ብር፣ ጥልቅ ጽዳት ${P.deepClean.toLocaleString("en")} ብር፣ የመግቢያ ወይም የመውጫ ጽዳት ${P.moveClean.toLocaleString("en")} ብር።`,
				"እነዚህ የአንድ ድርጅት መነሻ ዋጋዎች ናቸው። ሰፊ ወይም በጣም የቆሸሸ ቤት የበለጠ ያስከፍላል፤ ውጤቱን እንደ ዝቅተኛ ግምት ይውሰዱት።",
				"በክፍል ብዛት የተገመተ ጭማሪ አናክልም። በቤትዎ ስፋትና ሁኔታ ላይ የተመሰረተ ዋጋ ይጠይቁ።",
			],
			faqs: [
				{ question: "በአዲስ አበባ የቤት ጽዳት ስንት ያስከፍላል?", answer: `አንድ የአዲስ አበባ ድርጅት መደበኛ የቤት ጽዳት ከ${P.standardVisit.toLocaleString("en")} ብር ጀምሮ እንደሚሰጥ አሳትሟል (በዲሴምበር 20 ቀን 2026 የተረጋገጠ)። የመጨረሻው ዋጋ በቤቱ ስፋት፣ በሁኔታውና በሚካተቱት ስራዎች ይወሰናል።` },
				{ question: "በመደበኛና በጥልቅ ጽዳት መካከል ያለው ልዩነት ምንድን ነው?", answer: "መደበኛ ጽዳት ወለል፣ አቧራ፣ ወጥ ቤትና መታጠቢያ ቤትን ይሸፍናል። ጥልቅ ጽዳት የተጠራቀመ ቅባትን፣ ከዕቃዎች ኋላና ስር ያለውን ቆሻሻ ይጨምራል። የስራ ዝርዝሩን ከአገልግሎት ሰጪው ጋር ያረጋግጡ።" },
			],
		},
	},
	{
		slug: "sofa-cleaning-cost-calculator",
		calculator: "sofa",
		serviceHref: SOFA,
		related: ["carpet-cleaning-cost-calculator", "home-cleaning-cost-calculator", "moving-into-new-apartment-checklist"],
		sources: ["che", "sameclean"],
		en: {
			name: "Sofa cleaning cost calculator",
			title: "Sofa Cleaning Price Calculator, Addis Ababa",
			h1: "Sofa cleaning cost calculator for Addis Ababa",
			description: "Estimate sofa cleaning costs in Addis Ababa in birr from two published local prices, or check a quote you have received.",
			intro: "Enter how many sofas you want cleaned. The estimate uses the starting prices that two Addis Ababa cleaning companies publish.",
			fields: [
				count("pieces", "Number of sofas", 1, 20),
				etb("quote", "Your own quote per sofa", 0, "Leave at 0 to use the published starting prices."),
				etb("extra", "Extra costs for the job", 0, "Stain treatment, chairs, ottomans or transport."),
			],
			method: [
				`The low figure uses ${P.sofaLow.toLocaleString("en")} ETB per small sofa and the high figure uses ${P.sofaHigh.toLocaleString("en")} ETB, the two published starting prices.`,
				"Both are “from” prices. L-shaped, sectional and majlis seating is quoted by size and can cost more than the high figure.",
				"Companies may charge less per sofa for several at once. Ask for one price for the full job.",
			],
			faqs: [
				{ question: "How much does sofa cleaning cost in Addis Ababa?", answer: `Two local companies publish starting prices of ${P.sofaLow.toLocaleString("en")} ETB and ${P.sofaHigh.toLocaleString("en")} ETB (checked 20 December 2026). Size, fabric and stains decide the final price.` },
				{ question: "What should I send to get an accurate quote?", answer: "Send photos of the whole set, the number of seats, the fabric care label and close-ups of any stains. Ask about drying time and whether transport is included." },
			],
		},
		am: {
			name: "የሶፋ ጽዳት ዋጋ ማስያ",
			title: "የሶፋ ጽዳት ዋጋ ማስያ በአዲስ አበባ",
			h1: "የሶፋ ጽዳት ዋጋ ማስያ በአዲስ አበባ",
			description: "በአዲስ አበባ የሶፋ ጽዳት ዋጋን ከሁለት የታተሙ የአካባቢ ዋጋዎች በመነሳት በብር ያስሉ።",
			intro: "ማጽዳት የሚፈልጉትን የሶፋ ብዛት ያስገቡ። ግምቱ ሁለት የአዲስ አበባ የጽዳት ድርጅቶች ባሳተሟቸው መነሻ ዋጋዎች ላይ የተመሰረተ ነው።",
			fields: [
				count("pieces", "የሶፋ ብዛት", 1, 20),
				etb("quote", "ለአንድ ሶፋ የተነገረዎት ዋጋ", 0, "የታተሙትን መነሻ ዋጋዎች ለመጠቀም 0 ይተዉት።"),
				etb("extra", "ተጨማሪ ወጪ", 0, "ለዕድፍ ማስለቀቂያ፣ ለወንበር ወይም ለትራንስፖርት።"),
			],
			method: [
				`ዝቅተኛው ግምት በአንድ ትንሽ ሶፋ ${P.sofaLow.toLocaleString("en")} ብር፣ ከፍተኛው ደግሞ ${P.sofaHigh.toLocaleString("en")} ብር በሆኑ ሁለት የታተሙ መነሻ ዋጋዎች ላይ የተመሰረተ ነው።`,
				"ሁለቱም መነሻ ዋጋዎች ናቸው። ኤል ቅርጽ ያላቸው ሶፋዎችና መጅሊስ በመጠናቸው ስለሚተመኑ ከዚህ በላይ ሊያስከፍሉ ይችላሉ።",
				"ብዙ ሶፋ በአንድ ጊዜ ሲጸዳ ዋጋው ሊቀንስ ስለሚችል ለሙሉ ስራው አንድ ዋጋ ይጠይቁ።",
			],
			faqs: [
				{ question: "በአዲስ አበባ የሶፋ ጽዳት ስንት ያስከፍላል?", answer: `ሁለት የአካባቢ ድርጅቶች ከ${P.sofaLow.toLocaleString("en")} ብር እና ከ${P.sofaHigh.toLocaleString("en")} ብር ጀምሮ ዋጋ አሳትመዋል (በዲሴምበር 20 ቀን 2026 የተረጋገጠ)። መጠን፣ የጨርቅ ዓይነትና ዕድፍ የመጨረሻውን ዋጋ ይወስናሉ።` },
				{ question: "ትክክለኛ ዋጋ ለማግኘት ምን መላክ አለብኝ?", answer: "የሶፋውን ሙሉ ፎቶ፣ የመቀመጫ ብዛት፣ የጨርቁን ዓይነትና የዕድፉን ቅርብ ፎቶ ይላኩ። የሚደርቅበትን ጊዜና ትራንስፖርት መካተቱን ይጠይቁ።" },
			],
		},
	},
	{
		slug: "carpet-cleaning-cost-calculator",
		calculator: "carpet",
		serviceHref: SOFA,
		related: ["sofa-cleaning-cost-calculator", "home-cleaning-cost-calculator", "moving-into-new-apartment-checklist"],
		sources: ["che", "sameclean", "zemenCarpet"],
		en: {
			name: "Carpet cleaning cost calculator",
			title: "Carpet Cleaning Price Calculator (per m²), Addis Ababa",
			h1: "Carpet cleaning cost calculator for Addis Ababa",
			description: "Work out carpet cleaning costs in Addis Ababa from the carpet size in square metres, using published local rates in birr.",
			intro: "Measure the carpet in metres. Carpet cleaning in Addis Ababa is usually priced per square metre, so size gives you a good first estimate.",
			fields: [
				{ id: "length", type: "number", label: "Length", value: 3, min: 0, max: 100, step: 0.1, unit: "m" },
				{ id: "width", type: "number", label: "Width", value: 4, min: 0, max: 100, step: 0.1, unit: "m" },
				count("count", "Carpets of this size", 1, 50),
				etb("quote", "Your own quote per m²", 0, "Leave at 0 to use the published rates."),
				etb("minimum", "Minimum charge, if any", 0),
			],
			method: [
				"Area is length × width × number of carpets.",
				`The range uses the published rates of ${P.carpetLow} and ${P.carpetHigh} ETB per m².`,
				"Both companies at the lower rate say pickup and delivery in Addis Ababa is included. Confirm this before booking.",
				"Wool, silk, heavy stains and fitted carpet may be priced differently.",
			],
			faqs: [
				{ question: "How much is carpet cleaning per square metre in Addis Ababa?", answer: `Published rates checked on 20 December 2026 were ${P.carpetLow} to ${P.carpetHigh} ETB per m². A 3 × 4 metre carpet at those rates costs ${(12 * P.carpetLow).toLocaleString("en")} to ${(12 * P.carpetHigh).toLocaleString("en")} ETB.` },
				{ question: "Is pickup included?", answer: "Two of the companies we checked include pickup and delivery within Addis Ababa for area rugs. Others may charge for it or clean at your home." },
			],
		},
		am: {
			name: "የምንጣፍ ጽዳት ዋጋ ማስያ",
			title: "የምንጣፍ ጽዳት ዋጋ ማስያ በካሬ ሜትር",
			h1: "የምንጣፍ ጽዳት ዋጋ ማስያ በአዲስ አበባ",
			description: "የምንጣፍዎን ስፋት በካሬ ሜትር አስገብተው በአዲስ አበባ የጽዳት ዋጋውን በብር ያስሉ።",
			intro: "ምንጣፉን በሜትር ይለኩ። በአዲስ አበባ የምንጣፍ ጽዳት ብዙ ጊዜ በካሬ ሜትር ስለሚተመን ስፋቱ ጥሩ የመነሻ ግምት ይሰጣል።",
			fields: [
				{ id: "length", type: "number", label: "ርዝመት", value: 3, min: 0, max: 100, step: 0.1, unit: "ሜ" },
				{ id: "width", type: "number", label: "ስፋት", value: 4, min: 0, max: 100, step: 0.1, unit: "ሜ" },
				count("count", "ተመሳሳይ መጠን ያላቸው ምንጣፎች", 1, 50),
				etb("quote", "በካሬ ሜትር የተነገረዎት ዋጋ", 0, "የታተሙትን ዋጋዎች ለመጠቀም 0 ይተዉት።"),
				etb("minimum", "ዝቅተኛ ክፍያ ካለ", 0),
			],
			method: [
				"ስፋቱ ርዝመት × ወርድ × የምንጣፍ ብዛት ነው።",
				`ግምቱ በካሬ ሜትር ${P.carpetLow} እና ${P.carpetHigh} ብር በሆኑ የታተሙ ዋጋዎች ላይ የተመሰረተ ነው።`,
				"ዝቅተኛውን ዋጋ ያሳተሙት ሁለቱም ድርጅቶች በአዲስ አበባ ውስጥ መውሰድና መመለስ እንደሚካተት ይገልጻሉ። ከማዘዝዎ በፊት ያረጋግጡ።",
				"የሱፍና የሐር ምንጣፍ ወይም ከባድ ዕድፍ የተለየ ዋጋ ሊኖረው ይችላል።",
			],
			faqs: [
				{ question: "በአዲስ አበባ የምንጣፍ ጽዳት በካሬ ሜትር ስንት ነው?", answer: `በዲሴምበር 20 ቀን 2026 የተረጋገጡ የታተሙ ዋጋዎች በካሬ ሜትር ከ${P.carpetLow} እስከ ${P.carpetHigh} ብር ናቸው። 3 × 4 ሜትር ምንጣፍ በዚህ ዋጋ ከ${(12 * P.carpetLow).toLocaleString("en")} እስከ ${(12 * P.carpetHigh).toLocaleString("en")} ብር ያስከፍላል።` },
				{ question: "መውሰድና መመለስ ይካተታል?", answer: "ካረጋገጥናቸው ድርጅቶች ሁለቱ በአዲስ አበባ ውስጥ መውሰድና መመለስን ያካትታሉ። ሌሎች ሊያስከፍሉ ወይም በቤትዎ ሊያጸዱ ይችላሉ።" },
			],
		},
	},
	{
		slug: "monthly-domestic-help-cost-calculator",
		calculator: "monthly",
		serviceHref: "/services/domestic-help",
		related: ["housemaid-salary-calculator", "part-time-vs-full-time-maid", "household-maintenance-cost-estimator"],
		sources: ["zemenHousemaid", "che"],
		en: {
			name: "Monthly domestic help calculator",
			title: "Monthly Domestic Help Cost Calculator, Ethiopia",
			h1: "Monthly domestic help cost calculator",
			description: "Add up housemaid, nanny, cook and cleaning costs with meals, transport and supplies to plan a monthly household help budget in birr.",
			intro: "Salaries are only part of the budget. Add everyone who helps at home, then meals, transport, supplies and a reserve for holidays or replacement cover.",
			fields: [
				etb("housemaid", "Housemaid pay per month", P.housemaidMonth, "Example from one current listing. Enter your own figure."),
				etb("nanny", "Nanny pay per month", 0),
				etb("cook", "Cook pay per month", 0),
				count("visits", "Cleaner visits per month", 0, 31),
				etb("visitCost", "Cost per cleaner visit", P.standardVisit),
				etb("meals", "Meals for workers per month", 0),
				etb("transport", "Transport for workers per month", 0),
				etb("supplies", "Cleaning supplies per month", 0),
				{ id: "reserve", type: "number", label: "Reserve", value: 10, min: 0, max: 100, step: 1, unit: "%", help: "For holiday bonuses, sick days or cover." },
			],
			method: [
				"The total is salaries, cleaner visits and household costs, plus the reserve percentage you choose.",
				"The yearly figure is the monthly total × 12.",
				"The 10% reserve is a planning example, not a rule. Set it to 0 to leave it out.",
			],
			faqs: [
				{ question: "What costs do families forget when hiring domestic help?", answer: "Meals, transport, cleaning supplies, holiday bonuses and cover for rest days or illness. Add them here before you agree a salary so the arrangement stays affordable." },
				{ question: "How can I lower the cost without cutting pay?", answer: "Match the schedule to the work. A few planned visits a week may be enough for a small home. Compare both options with our part-time and full-time tool." },
			],
		},
		am: {
			name: "ወርሃዊ የቤት ውስጥ እገዛ ወጪ ማስያ",
			title: "ወርሃዊ የቤት ውስጥ እገዛ ወጪ ማስያ",
			h1: "ወርሃዊ የቤት ውስጥ እገዛ ወጪ ማስያ",
			description: "የቤት ሰራተኛ፣ የሞግዚት፣ የምግብ አብሳይና የጽዳት ወጪን ከምግብ፣ ከትራንስፖርትና ከጽዳት ዕቃ ጋር ደምረው ወርሃዊ በጀትዎን ያቅዱ።",
			intro: "ደሞዝ የወጪው አንድ ክፍል ብቻ ነው። በቤትዎ የሚያግዙትን ሁሉ፣ ከዚያ ምግብ፣ ትራንስፖርት፣ የጽዳት ዕቃና ለበዓል ወይም ለተተኪ የሚሆን መጠባበቂያ ይጨምሩ።",
			fields: [
				etb("housemaid", "የቤት ሰራተኛ ደሞዝ በወር", P.housemaidMonth, "ከአንድ ማስታወቂያ የተወሰደ ምሳሌ ነው። የራስዎን ያስገቡ።"),
				etb("nanny", "የሞግዚት ደሞዝ በወር", 0),
				etb("cook", "የምግብ አብሳይ ደሞዝ በወር", 0),
				count("visits", "በወር የጽዳት ጉብኝት ብዛት", 0, 31),
				etb("visitCost", "የአንድ ጽዳት ዋጋ", P.standardVisit),
				etb("meals", "የሰራተኞች ምግብ በወር", 0),
				etb("transport", "የሰራተኞች ትራንስፖርት በወር", 0),
				etb("supplies", "የጽዳት ዕቃ በወር", 0),
				{ id: "reserve", type: "number", label: "መጠባበቂያ", value: 10, min: 0, max: 100, step: 1, unit: "%", help: "ለበዓል ጉርሻ፣ ለህመም ቀን ወይም ለተተኪ።" },
			],
			method: [
				"ድምሩ ደሞዝ፣ የጽዳት ጉብኝትና የቤት ወጪ ሲደመሩ ከመረጡት መጠባበቂያ ጋር ነው።",
				"ዓመታዊው ወጪ ወርሃዊው ድምር × 12 ነው።",
				"10% መጠባበቂያው የዕቅድ ምሳሌ እንጂ ደንብ አይደለም። ላለማካተት 0 ያስገቡ።",
			],
			faqs: [
				{ question: "ቤተሰቦች የቤት ሰራተኛ ሲቀጥሩ የሚረሱት ወጪ ምንድን ነው?", answer: "ምግብ፣ ትራንስፖርት፣ የጽዳት ዕቃ፣ የበዓል ጉርሻ እንዲሁም በዕረፍት ወይም በህመም ቀን የሚተካ ሰው ወጪ ናቸው። ደሞዝ ከመስማማትዎ በፊት እዚህ ይጨምሯቸው።" },
			],
		},
	},
	{
		slug: "part-time-vs-full-time-maid",
		calculator: "compare",
		serviceHref: HOUSEMAID,
		related: ["housemaid-salary-calculator", "monthly-domestic-help-cost-calculator", "domestic-worker-interview-checklist"],
		sources: ["che", "zemenHousemaid"],
		en: {
			name: "Part-time vs full-time maid",
			title: "Part-Time vs Full-Time Maid: Cost Comparison",
			h1: "Part-time or full-time maid: compare the cost",
			description: "Compare the monthly cost of a part-time maid and a full-time housemaid in Addis Ababa, and find the number of visits where full-time costs the same.",
			intro: "Enter what each option would cost you. The comparison shows the monthly difference and how many part-time visits add up to one full-time salary.",
			fields: [
				etb("visitCost", "Part-time cost per visit", P.standardVisit, "Example: one company's published cleaning visit. An individual worker's day rate may differ."),
				etb("visitExtras", "Transport or meals per visit", 0),
				count("visitsPerWeek", "Part-time visits per week", 1, 7),
				etb("fullSalary", "Full-time pay per month", P.housemaidMonth, "Example from one current listing."),
				etb("fullExtras", "Full-time meals, transport and allowances per month", 0),
			],
			method: [
				"Part-time cost is the cost per visit × visits per week × 4.33 weeks.",
				"The break-even figure is the full-time monthly cost divided by the cost of one visit.",
				"Cost is one factor. Full-time help also covers cooking, laundry and daily tidying that a cleaning visit may not include.",
			],
			faqs: [
				{ question: "When does a part-time maid make more sense?", answer: "When the work fits into a few set visits, such as weekly cleaning or ironing for a small household. If you need help with meals or children most days, compare a full-time arrangement." },
				{ question: "What is a temelalash housemaid?", answer: "Temelalash (ተመላላሽ) means someone who commutes: the worker comes for agreed hours and goes home, instead of living in your house. It can be part-time or full-time." },
			],
		},
		am: {
			name: "ተመላላሽ በከፊል ወይስ በሙሉ ጊዜ?",
			title: "የከፊል ወይስ የሙሉ ጊዜ የቤት ሰራተኛ? የወጪ ንጽጽር",
			h1: "የከፊል ጊዜ ወይስ የሙሉ ጊዜ የቤት ሰራተኛ፦ ወጪውን ያወዳድሩ",
			description: "በአዲስ አበባ የከፊል ጊዜ ተመላላሽና የሙሉ ጊዜ የቤት ሰራተኛ ወርሃዊ ወጪን በብር ያወዳድሩ።",
			intro: "የእያንዳንዱን አማራጭ ወጪ ያስገቡ። ንጽጽሩ የወር ልዩነቱንና ስንት የከፊል ጊዜ ጉብኝት ከአንድ የሙሉ ጊዜ ደሞዝ ጋር እንደሚተካከል ያሳያል።",
			fields: [
				etb("visitCost", "የከፊል ጊዜ ክፍያ በአንድ ጊዜ", P.standardVisit, "ምሳሌ፦ አንድ ድርጅት ያሳተመው የጽዳት ዋጋ። የግለሰብ የቀን ክፍያ ሊለይ ይችላል።"),
				etb("visitExtras", "ትራንስፖርት ወይም ምግብ በአንድ ጊዜ", 0),
				count("visitsPerWeek", "በሳምንት የጉብኝት ብዛት", 1, 7),
				etb("fullSalary", "የሙሉ ጊዜ ደሞዝ በወር", P.housemaidMonth, "ከአንድ ማስታወቂያ የተወሰደ ምሳሌ።"),
				etb("fullExtras", "የሙሉ ጊዜ ምግብ፣ ትራንስፖርትና አበል በወር", 0),
			],
			method: [
				"የከፊል ጊዜ ወጪ የአንድ ጊዜ ክፍያ × በሳምንት የጉብኝት ብዛት × 4.33 ሳምንታት ነው።",
				"እኩል የሚሆንበት ነጥብ የሙሉ ጊዜ ወርሃዊ ወጪ ለአንድ ጉብኝት ዋጋ ሲካፈል ነው።",
				"ወጪ ብቸኛው መስፈርት አይደለም። የሙሉ ጊዜ ሰራተኛ ምግብ ማብሰል፣ ልብስ ማጠብና የዕለት ጽዳትን ልትሸፍን ትችላለች።",
			],
			faqs: [
				{ question: "ተመላላሽ የቤት ሰራተኛ ማለት ምን ማለት ነው?", answer: "በተስማሙበት ሰዓት መጥታ ሰርታ ወደ ቤቷ የምትመለስ ሰራተኛ ማለት ነው። በከፊል ወይም በሙሉ ጊዜ ልትሰራ ትችላለች።" },
				{ question: "የከፊል ጊዜ ሰራተኛ መቼ ይሻላል?", answer: "ስራው በሳምንት በጥቂት ቀናት የሚያልቅ ከሆነ፣ ለምሳሌ ለትንሽ ቤተሰብ ሳምንታዊ ጽዳት ወይም መተኮስ። በየቀኑ የምግብ ወይም የልጅ እንክብካቤ ካስፈለገ የሙሉ ጊዜን ያወዳድሩ።" },
			],
		},
	},
	{
		slug: "household-maintenance-cost-estimator",
		calculator: "maintenance",
		serviceHref: MAINTENANCE,
		related: ["home-cleaning-cost-calculator", "monthly-domestic-help-cost-calculator", "moving-into-new-apartment-checklist"],
		sources: ["zemenIndex", "che"],
		en: {
			name: "Household maintenance estimator",
			title: "Household Maintenance Cost Estimator, Addis Ababa",
			h1: "Household maintenance cost estimator",
			description: "Plan a yearly home maintenance budget in birr for electrical, plumbing, handyman, AC and deep cleaning work in Addis Ababa.",
			intro: "Enter how many jobs you expect in a year and what each one costs. You get a yearly budget and the amount to put aside each month.",
			fields: [
				count("electricianJobs", "Electrician jobs per year", 1, 50),
				etb("electricianCost", "Cost per electrician job", 0),
				count("plumberJobs", "Plumber jobs per year", 1, 50),
				etb("plumberCost", "Cost per plumber job", 0, "Enter a quote. Too few providers list prices for a fair example."),
				count("handymanJobs", "Handyman jobs per year", 1, 50),
				etb("handymanCost", "Cost per handyman job", 0),
				count("acJobs", "AC services per year", 0, 50),
				etb("acCost", "Cost per AC service", 0, "Enter a quote."),
				count("deepCleanJobs", "Deep cleans per year", 1, 12),
				etb("deepCleanCost", "Cost per deep clean", P.deepClean),
				etb("parts", "Parts and materials per year", 0),
			],
			method: [
				"Each line is jobs per year × cost per job. Parts and materials are added at the end.",
				"Where a cost is already filled in for an electrician or handyman, it is the middle price (median) of current Zemen Service listings. It is shown only when at least five providers list that service.",
				"Listing prices are usually for a basic job. Emergency work, large repairs and spare parts cost more.",
			],
			faqs: [
				{ question: "How much should I save for home maintenance?", answer: "It depends on the age of the home, its equipment and whether a landlord pays. List the jobs you had last year, price them here and set aside the monthly amount." },
				{ question: "Who pays for repairs in a rented home?", answer: "That depends on your rental agreement. Check it, and get the landlord's written approval before paying for larger repairs." },
			],
		},
		am: {
			name: "የቤት ጥገና ወጪ ማስያ",
			title: "የቤት ጥገና ወጪ ማስያ በአዲስ አበባ",
			h1: "የቤት ጥገና ወጪ ማስያ",
			description: "በአዲስ አበባ ለኤሌክትሪክ፣ ለቧንቧ፣ ለአጠቃላይ ጥገና፣ ለኤሲና ለጥልቅ ጽዳት ዓመታዊ በጀትዎን በብር ያቅዱ።",
			intro: "በዓመት ስንት ስራ እንደሚጠብቁና የእያንዳንዱን ዋጋ ያስገቡ። ዓመታዊ በጀትዎንና በየወሩ ማስቀመጥ ያለብዎትን ያገኛሉ።",
			fields: [
				count("electricianJobs", "የኤሌክትሪክ ስራ በዓመት", 1, 50),
				etb("electricianCost", "የአንድ ኤሌክትሪክ ስራ ዋጋ", 0),
				count("plumberJobs", "የቧንቧ ስራ በዓመት", 1, 50),
				etb("plumberCost", "የአንድ ቧንቧ ስራ ዋጋ", 0, "የተነገረዎትን ዋጋ ያስገቡ። ለምሳሌ የሚሆን በቂ መረጃ የለም።"),
				count("handymanJobs", "አጠቃላይ ጥገና በዓመት", 1, 50),
				etb("handymanCost", "የአንድ አጠቃላይ ጥገና ዋጋ", 0),
				count("acJobs", "የኤሲ ሰርቪስ በዓመት", 0, 50),
				etb("acCost", "የአንድ ኤሲ ሰርቪስ ዋጋ", 0, "የተነገረዎትን ዋጋ ያስገቡ።"),
				count("deepCleanJobs", "ጥልቅ ጽዳት በዓመት", 1, 12),
				etb("deepCleanCost", "የአንድ ጥልቅ ጽዳት ዋጋ", P.deepClean),
				etb("parts", "መለዋወጫና ዕቃ በዓመት", 0),
			],
			method: [
				"እያንዳንዱ መስመር በዓመት የስራ ብዛት × የአንድ ስራ ዋጋ ነው። መለዋወጫ በመጨረሻ ይደመራል።",
				"ለኤሌክትሪክ ወይም ለአጠቃላይ ጥገና ዋጋ ተሞልቶ ካገኙት፣ በዘመን ሰርቪስ ላይ ያሉ ወቅታዊ ማስታወቂያዎች መካከለኛ ዋጋ ነው። ቢያንስ አምስት አገልግሎት ሰጪዎች ሲኖሩ ብቻ ይታያል።",
				"የማስታወቂያ ዋጋ ብዙ ጊዜ ለቀላል ስራ ነው። አስቸኳይ ስራ፣ ትልቅ ጥገናና መለዋወጫ የበለጠ ያስከፍላሉ።",
			],
			faqs: [
				{ question: "ለቤት ጥገና ስንት ማስቀመጥ አለብኝ?", answer: "በቤቱ ዕድሜ፣ በዕቃዎቹና አከራይ በሚከፍለው ይወሰናል። ባለፈው ዓመት ያሰሩትን ይዘርዝሩ፣ ዋጋቸውን እዚህ ያስገቡና ወርሃዊውን መጠን ያስቀምጡ።" },
			],
		},
	},
	{
		slug: "domestic-worker-interview-checklist",
		serviceHref: HOUSEMAID,
		related: ["housemaid-salary-calculator", "part-time-vs-full-time-maid", "monthly-domestic-help-cost-calculator"],
		sources: [],
		en: {
			name: "Domestic worker interview checklist",
			title: "Housemaid & Nanny Interview Checklist",
			h1: "Domestic worker interview checklist",
			description: "Questions to ask a housemaid, nanny or cook before hiring in Ethiopia: identity, experience, duties, pay, rest days and safety. Tick, print or share.",
			intro: "Use this list to run a fair, complete interview with a housemaid, nanny or cook. Your ticks stay on this device.",
			checklist: [
				{ title: "Before you meet", items: ["Write down the tasks, days and hours you need", "Decide whether the role is live-in or live-out", "Set a pay range and what it includes, such as meals or transport", "Agree who else in the family should be present"] },
				{ title: "Identity and references", items: ["See an original ID, such as a Fayda National ID, and check that the photo and name match", "Confirm the applicant is an adult", "Ask for a previous employer or another reference, and call them", "Ask permission before you copy or keep any document"] },
				{ title: "Experience", items: ["Which homes or roles have you worked in, and for how long?", "Which tasks do you do well, and which would you like to be shown?", "Which appliances have you used: washing machine, oven, vacuum cleaner?", "What dishes do you cook most often? Any experience with allergies or fasting meals?"] },
				{ title: "If children are involved", items: ["What ages have you cared for?", "What would you do if a child had a fever, choked or fell?", "Is there a recent medical checkup?", "Plan a supervised trial before any time alone with children"] },
				{ title: "Terms to agree in writing", items: ["Duties, start date and trial period", "Pay amount, pay day and payment method", "Working hours, weekly rest day and holidays", "Meals, transport and, for live-in roles, a private and safe place to sleep", "Notice period for both sides"] },
				{ title: "Safety and respect", items: ["Show the gas, electricity and water shut-offs", "Share emergency numbers and the house address", "Say clearly where cameras are, and never place them in private areas", "Leave time for the applicant's own questions"] },
			],
			method: ["This is practical guidance, not legal advice.", "Skip personal questions that have nothing to do with the job, such as religion, ethnicity or plans to have children."],
			faqs: [
				{ question: "What documents should I check before hiring a housemaid?", answer: "Check an original ID such as a Fayda National ID, and contact at least one reference. For childcare, also ask about a recent medical checkup. Providers on Zemen Service submit an ID and service documents for review before taking jobs." },
				{ question: "Should I have a written agreement?", answer: "Yes. Even a one-page agreement on duties, pay, hours and rest days prevents most disputes. Give the worker a copy in a language they read." },
			],
		},
		am: {
			name: "የቤት ሰራተኛ ቃለ መጠይቅ ዝርዝር",
			title: "የቤት ሰራተኛና የሞግዚት ቃለ መጠይቅ ዝርዝር",
			h1: "የቤት ሰራተኛ ቃለ መጠይቅ ማረጋገጫ ዝርዝር",
			description: "የቤት ሰራተኛ፣ ሞግዚት ወይም ምግብ አብሳይ ከመቅጠርዎ በፊት የሚጠይቋቸው ጥያቄዎች፦ መታወቂያ፣ ልምድ፣ ስራ፣ ክፍያ፣ የዕረፍት ቀንና ደህንነት።",
			intro: "ከቤት ሰራተኛ፣ ከሞግዚት ወይም ከምግብ አብሳይ ጋር ፍትሃዊና የተሟላ ቃለ መጠይቅ ለማድረግ ይህን ዝርዝር ይጠቀሙ። ምልክት ያደረጉት በዚህ ስልክ ወይም ኮምፒውተር ላይ ብቻ ይቀመጣል።",
			checklist: [
				{ title: "ከመገናኘትዎ በፊት", items: ["የሚፈልጉትን ስራ፣ ቀንና ሰዓት ይጻፉ", "አዳሪ ወይስ ተመላላሽ እንደሚፈልጉ ይወስኑ", "የክፍያ መጠንና የሚያካትተውን (ምግብ፣ ትራንስፖርት) ይወስኑ", "ከቤተሰብ ማን መገኘት እንዳለበት ይስማሙ"] },
				{ title: "መታወቂያና ዋቢ", items: ["ዋናውን መታወቂያ (ለምሳሌ ፋይዳ) ይመልከቱ፤ ፎቶና ስሙ መመሳሰሉን ያረጋግጡ", "አመልካቹ ለአካለ መጠን የደረሰ መሆኑን ያረጋግጡ", "የቀድሞ ቀጣሪ ወይም ሌላ ዋቢ ይጠይቁና ይደውሉ", "ሰነድ ከመገልበጥዎ ወይም ከመያዝዎ በፊት ፈቃድ ይጠይቁ"] },
				{ title: "የስራ ልምድ", items: ["ከዚህ በፊት የት እና ለምን ያህል ጊዜ ሰርተዋል?", "የትኞቹን ስራዎች በደንብ ይሰራሉ? የትኞቹን እንዲያሳዩዎት ይፈልጋሉ?", "የትኞቹን መሳሪያዎች ተጠቅመዋል፦ ልብስ ማጠቢያ፣ ምድጃ፣ ቫኩም?", "ብዙ ጊዜ የሚያበስሉት ምግብ ምንድን ነው? የጾም ምግብ ወይም አለርጂ ላይ ልምድ አለዎት?"] },
				{ title: "ልጆች ካሉ", items: ["በየትኛው ዕድሜ ያሉ ልጆችን ተንከባክበዋል?", "ልጅ ቢያተኩስ፣ ቢታነቅ ወይም ቢወድቅ ምን ያደርጋሉ?", "በቅርቡ የጤና ምርመራ አድርገዋል?", "ከልጆች ጋር ብቻቸውን ከመተዎ በፊት በክትትል የሙከራ ጊዜ ያዘጋጁ"] },
				{ title: "በጽሑፍ የሚስማሙባቸው", items: ["የስራ ዝርዝር፣ የሚጀመርበት ቀንና የሙከራ ጊዜ", "የክፍያ መጠን፣ የክፍያ ቀንና መንገድ", "የስራ ሰዓት፣ ሳምንታዊ የዕረፍት ቀንና በዓላት", "ምግብ፣ ትራንስፖርት፤ ለአዳሪ ደግሞ ደህንነቱ የተጠበቀ የግል መኝታ", "ከሁለቱም ወገን የቅድሚያ ማስታወቂያ ጊዜ"] },
				{ title: "ደህንነትና አክብሮት", items: ["የጋዝ፣ የመብራትና የውሃ መዝጊያዎችን ያሳዩ", "የአደጋ ጊዜ ስልኮችንና የቤቱን አድራሻ ይስጡ", "ካሜራ ያለበትን በግልጽ ይንገሩ፤ በግል ቦታዎች በፍጹም አያስቀምጡ", "ለአመልካቹ ጥያቄዎች ጊዜ ይስጡ"] },
			],
			method: ["ይህ ተግባራዊ መመሪያ እንጂ የሕግ ምክር አይደለም።", "ከስራው ጋር ግንኙነት የሌላቸውን እንደ ሃይማኖት፣ ብሔር ወይም የመውለድ ዕቅድ ያሉ የግል ጥያቄዎች ይተዉ።"],
			faqs: [
				{ question: "የቤት ሰራተኛ ከመቅጠሬ በፊት ምን ሰነድ ማየት አለብኝ?", answer: "እንደ ፋይዳ ያለ ዋና መታወቂያ ይመልከቱና ቢያንስ አንድ ዋቢ ያነጋግሩ። ለልጅ እንክብካቤ የቅርብ ጊዜ የጤና ምርመራም ይጠይቁ።" },
			],
		},
	},
	{
		slug: "moving-into-new-apartment-checklist",
		serviceHref: MOVING,
		related: ["home-cleaning-cost-calculator", "household-maintenance-cost-estimator", "carpet-cleaning-cost-calculator"],
		sources: [],
		en: {
			name: "New apartment moving checklist",
			title: "Moving Into a New Apartment Checklist, Addis Ababa",
			h1: "Moving into a new apartment checklist",
			description: "A checklist for moving into an apartment or condominium in Addis Ababa: agreement, water, power, security, cleaning, movers and first-week repairs.",
			intro: "Work through these steps before you sign, before you move and in your first week. Your ticks stay on this device.",
			checklist: [
				{ title: "Before you sign or pay", items: ["Confirm who owns the home and who may rent it out", "Read the agreement: rent, advance payment, deposit, notice and repairs", "Ask about service charges for guards, lift, waste and generator fuel", "Photograph existing damage and send it to the owner", "Check mobile signal and which internet providers reach the building"] },
				{ title: "Water and power", items: ["Run every tap, shower and toilet, and look for leaks", "Ask how often water is interrupted and check the tank and pump", "Test sockets, lights and the water heater", "Find the breaker box and the main water valve", "Record the meter readings and agree who pays earlier bills"] },
				{ title: "Safety and security", items: ["Change the locks or lock cylinders", "Check window locks, balcony rails and the main gate", "Ask about guards, visitor rules and emergency exits", "Decide whether you need an intercom, CCTV or smoke alarm"] },
				{ title: "Before moving day", items: ["Book movers and confirm vehicle size, floor number and lift access", "Ask the building when moving is allowed", "Measure doors, stairs and the lift for large furniture", "Book cleaning while the rooms are still empty", "Pack documents, medicine and valuables to carry yourself"] },
				{ title: "First week", items: ["Fix leaks, loose sockets and blocked drains", "Have curtain rails, shelves and the TV mounted", "Connect the internet", "Save the numbers of the building manager, guard and a trusted electrician and plumber", "Give your new address to family, school and work"] },
			],
			method: ["Rental rules and building procedures differ. Use your agreement as the final word.", "Cleaning is easiest before furniture arrives, so book it first."],
			faqs: [
				{ question: "Should I clean before or after moving in?", answer: "Before. Empty rooms are quicker to clean, and cupboards, bathrooms and floors are ready when your furniture arrives." },
				{ question: "What should I ask movers in Addis Ababa?", answer: "Ask about vehicle size, number of workers, packing materials, stairs, waiting time and who is responsible for damage. Get the full price in writing." },
			],
		},
		am: {
			name: "ወደ አዲስ አፓርታማ መግቢያ ዝርዝር",
			title: "ወደ አዲስ አፓርታማ ሲገቡ የሚያረጋግጡት ዝርዝር",
			h1: "ወደ አዲስ አፓርታማ ሲገቡ የሚያረጋግጡት ዝርዝር",
			description: "በአዲስ አበባ ወደ አፓርታማ ወይም ኮንዶሚኒየም ሲገቡ፦ ውል፣ ውሃ፣ መብራት፣ ደህንነት፣ ጽዳት፣ ዕቃ ማጓጓዝና የመጀመሪያ ሳምንት ጥገና።",
			intro: "ከመፈረምዎ በፊት፣ ከመግባትዎ በፊትና በመጀመሪያው ሳምንት እነዚህን ይከተሉ። ምልክት ያደረጉት በዚህ ስልክ ወይም ኮምፒውተር ላይ ብቻ ይቀመጣል።",
			checklist: [
				{ title: "ከመፈረምዎ ወይም ከመክፈልዎ በፊት", items: ["የቤቱ ባለቤትና የማከራየት መብት ያለው ማን እንደሆነ ያረጋግጡ", "ውሉን ያንብቡ፦ ኪራይ፣ ቅድመ ክፍያ፣ መያዣ፣ ማስታወቂያና ጥገና", "የጥበቃ፣ የሊፍት፣ የቆሻሻና የጄነሬተር ክፍያ ይጠይቁ", "ያለውን ጉዳት ፎቶ አንስተው ለባለቤቱ ይላኩ", "የስልክ ኔትወርክና ወደ ሕንጻው የሚገባውን ኢንተርኔት ያረጋግጡ"] },
				{ title: "ውሃና መብራት", items: ["ቧንቧ፣ ሻወርና ሽንት ቤት ሁሉ ከፍተው መፍሰሱን ይመልከቱ", "ውሃ በምን ያህል ጊዜ እንደሚቋረጥ ይጠይቁ፤ ታንከሩንና ፓምፑን ይመልከቱ", "ሶኬት፣ አምፖልና የውሃ ማሞቂያ ይሞክሩ", "የመብራት መቆጣጠሪያና ዋናውን የውሃ መዝጊያ ይወቁ", "የቆጣሪ ንባብ ይመዝግቡና የቀድሞ ዕዳ ማን እንደሚከፍል ይስማሙ"] },
				{ title: "ደህንነት", items: ["ቁልፎችን ይቀይሩ", "የመስኮት መዝጊያ፣ የበረንዳ መደገፊያና ዋናውን በር ይመልከቱ", "ስለ ጥበቃ፣ ስለ እንግዳና ስለ አደጋ ጊዜ መውጫ ይጠይቁ", "ኢንተርኮም፣ ካሜራ ወይም የጭስ ማንቂያ እንደሚያስፈልግዎ ይወስኑ"] },
				{ title: "ዕቃ ከሚጓጓዝበት ቀን በፊት", items: ["የዕቃ ማጓጓዣ ይዘዙ፤ የመኪና መጠን፣ ፎቅና ሊፍት ያረጋግጡ", "ዕቃ ማስገባት የሚፈቀድበትን ሰዓት ይጠይቁ", "ለትልልቅ ዕቃዎች በር፣ ደረጃና ሊፍት ይለኩ", "ክፍሎቹ ባዶ እያሉ ጽዳት ይዘዙ", "ሰነድ፣ መድኃኒትና ውድ ዕቃ ለብቻ ይያዙ"] },
				{ title: "የመጀመሪያ ሳምንት", items: ["የሚያፈስ ቧንቧ፣ የላላ ሶኬትና የተዘጋ ፍሳሽ ያስጠግኑ", "የመጋረጃ ብረት፣ መደርደሪያና ቲቪ ያስሰቅሉ", "ኢንተርኔት ያስገቡ", "የሕንጻ አስተዳዳሪ፣ የጥበቃ፣ የኤሌክትሪክና የቧንቧ ባለሙያ ስልክ ይያዙ", "አዲሱን አድራሻ ለቤተሰብ፣ ለትምህርት ቤትና ለስራ ቦታ ያሳውቁ"] },
			],
			method: ["የኪራይና የሕንጻ ደንቦች ይለያያሉ። የመጨረሻው መመሪያ ውልዎ ነው።", "ዕቃ ከመግባቱ በፊት ማጽዳት ስለሚቀል ጽዳቱን አስቀድመው ይዘዙ።"],
			faqs: [
				{ question: "ጽዳቱ ከመግባቴ በፊት ይሻላል ወይስ በኋላ?", answer: "በፊት ይሻላል። ባዶ ክፍል ቶሎ ይጸዳል፤ ዕቃዎ ሲመጣም ቁም ሳጥን፣ መታጠቢያ ቤትና ወለል ዝግጁ ይሆናሉ።" },
			],
		},
	},
];

export function getTool(slug: string): ToolDefinition | null {
	return TOOLS.find((tool) => tool.slug === slug) ?? null;
}

export function toolPath(locale: ToolLocale, slug?: string): string {
	const base = locale === "am" ? "/am/tools" : "/tools";
	return slug ? `${base}/${slug}` : base;
}

/** Tools worth linking from a service page, matched by its booking URL. */
export function toolsForService(path: string): ToolDefinition[] {
	const extra: Record<string, string[]> = {
		[HOUSEMAID]: ["housemaid-salary-calculator", "part-time-vs-full-time-maid", "domestic-worker-interview-checklist"],
		[NANNY]: ["domestic-worker-interview-checklist", "monthly-domestic-help-cost-calculator"],
		[CLEANING]: ["home-cleaning-cost-calculator", "part-time-vs-full-time-maid"],
		"/services/domestic-help/deep-cleaning": ["home-cleaning-cost-calculator"],
		[SOFA]: ["sofa-cleaning-cost-calculator", "carpet-cleaning-cost-calculator"],
		[MOVING]: ["moving-into-new-apartment-checklist"],
		"/services/logistics/home-equipment-packing-and-moving": ["moving-into-new-apartment-checklist"],
		"/services/maintenance/plumber": ["household-maintenance-cost-estimator"],
		"/services/maintenance/electrician": ["household-maintenance-cost-estimator"],
		"/services/maintenance/general-handyman": ["household-maintenance-cost-estimator"],
		"/services/maintenance/ac-repair-and-service": ["household-maintenance-cost-estimator"],
	};
	return (extra[path] ?? []).flatMap((slug) => getTool(slug) ?? []);
}
