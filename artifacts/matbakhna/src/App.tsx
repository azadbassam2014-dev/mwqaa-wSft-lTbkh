import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ClerkProvider, SignIn, SignUp, useAuth, useClerk, useUser } from '@clerk/react';
import { publishableKeyFromHost } from '@clerk/react/internal';
import { shadcn } from '@clerk/themes';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { askCookingAssistant } from '@workspace/api-client-react';
import { ErrorBoundary } from '@/components/error-boundary';
import { InstallAppPrompt } from '@/components/install-app-prompt';
import { CalorieOnboarding } from '@/components/calorie-onboarding';
import { GardeningPage } from '@/pages/gardening';
import { NotebookPage } from '@/pages/notebook';
import { CaloriesPage } from '@/pages/calories';
import { PremiumAdminPage } from '@/pages/premium-admin';
import { cleanMarkdownForSpeech } from '@/lib/speech';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CakeSlice,
  ChefHat,
  Clock3,
  Coffee,
  Flame,
  GlassWater,
  Heart,
  Home as HomeIcon,
  Salad,
  Search,
  Share2,
  Sprout,
  Sparkles,
  Soup,
  Utensils,
  UsersRound,
  Volume2,
  VolumeX,
  type LucideIcon,
} from 'lucide-react';
import {
  Link,
  Route,
  Switch,
  useLocation,
  useParams,
  Router as WouterRouter,
} from 'wouter';

const queryClient = new QueryClient();
const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

if (!clerkPubKey) {
  throw new Error('Missing VITE_CLERK_PUBLISHABLE_KEY in .env file');
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: 'clerk',
  options: {
    logoPlacement: 'inside' as const,
    logoLinkUrl: basePath || '/',
    logoImageUrl: `${window.location.origin}${basePath}/logo.svg`,
  },
  variables: {
    colorPrimary: '#bd4727',
    colorForeground: '#45301f',
    colorMutedForeground: '#806f60',
    colorDanger: '#b83a32',
    colorBackground: '#fffaf2',
    colorInput: '#fffdf8',
    colorInputForeground: '#45301f',
    colorNeutral: '#ded2c0',
    fontFamily: "'IBM Plex Sans Arabic', sans-serif",
    borderRadius: '0.9rem',
  },
  elements: {
    rootBox: 'w-full flex justify-center',
    cardBox: 'bg-[#fffaf2] rounded-2xl w-[440px] max-w-full overflow-hidden',
    card: '!shadow-none !border-0 !bg-transparent !rounded-none',
    footer: '!shadow-none !border-0 !bg-transparent !rounded-none',
    headerTitle: 'text-[#45301f] font-bold',
    headerSubtitle: 'text-[#806f60]',
    socialButtonsBlockButtonText: 'text-[#45301f]',
    formFieldLabel: 'text-[#45301f]',
    footerActionLink: 'text-[#bd4727]',
    footerActionText: 'text-[#806f60]',
    dividerText: 'text-[#806f60]',
    identityPreviewEditButton: 'text-[#bd4727]',
    formFieldSuccessText: 'text-[#55733d]',
    alertText: 'text-[#b83a32]',
    logoBox: 'h-12',
    logoImage: 'max-h-12',
    socialButtonsBlockButton: 'border-[#ded2c0] bg-[#fffdf8] hover:bg-[#f4ecdf]',
    formButtonPrimary: 'bg-[#bd4727] hover:bg-[#a93d20] text-[#fffaf2]',
    formFieldInput: 'border-[#ded2c0] bg-[#fffdf8] text-[#45301f]',
    footerAction: 'border-[#ded2c0]',
    dividerLine: 'bg-[#ded2c0]',
    alert: 'border-[#e9b8b2] bg-[#fff1ef]',
    otpCodeFieldInput: 'border-[#ded2c0] bg-[#fffdf8] text-[#45301f]',
    formFieldRow: 'text-[#45301f]',
    main: 'text-[#45301f]',
  },
};

type Recipe = {
  id: string;
  title: string;
  description: string;
  category: string;
  categoryLabel: string;
  time: string;
  servings: string;
  difficulty: string;
  image: string;
  tag?: string;
  spiceNote?: string;
  ingredients: { name: string; amount: string }[];
  steps: string[];
};

type Category = { label: string; icon: LucideIcon };

const recipeData: Recipe[] = [
  {
    id: 'shakshuka',
    title: 'شكشوكة الصباح',
    description: 'طماطم ناضجة وبيض، في طبق واحد يملأ البيت برائحة تحبها.',
    category: 'فطور',
    categoryLabel: 'فطور',
    time: '25 دقيقة',
    servings: 'شخصان',
    difficulty: 'سهل',
    tag: 'اختيارنا اليوم',
    image: 'https://images.pexels.com/photos/566566/pexels-photo-566566.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'بيض كبير', amount: '٤ حبات' },
      { name: 'طماطم ناضجة', amount: '٤ حبات' },
      { name: 'فلفل رومي أخضر', amount: 'حبة واحدة' },
      { name: 'بصل أبيض صغير', amount: 'حبة واحدة' },
      { name: 'زيت زيتون', amount: 'ملعقتان كبيرتان' },
      { name: 'كمون وفلفل أسود', amount: 'حسب الرغبة' },
    ],
    steps: [
      'سخّني زيت الزيتون في مقلاة واسعة، ثم أضيفي البصل والفلفل وقلّبي حتى يطريا.',
      'أضيفي الطماطم المبشورة والكمون والملح، واتركي الصلصة على نار هادئة ١٠ دقائق حتى تتماسك.',
      'اصنعي أربع فجوات صغيرة في الصلصة، واكسري بيضة في كل فجوة.',
      'غطّي المقلاة واتركيها ٥–٧ دقائق. قدّميها دافئة مع خبز محمّص.',
    ],
  },
  {
    id: 'kabsa',
    title: 'كبسة الدجاج البيتية',
    description: 'نسخة مضبوطة من الطبق الذي يجمع العائلة حول السفرة.',
    category: 'غداء',
    categoryLabel: 'غداء',
    time: 'ساعة و١٠ دقائق',
    servings: '٤ أشخاص',
    difficulty: 'متوسط',
    tag: 'محبوب العائلة',
    spiceNote: 'لنكهة الكبسة الأصيلة، يُفضّل شراء البهارات من مصانع SunSlim Spices. للتواصل: 0795077969',
    image: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=1000&q=80',
    ingredients: [
      { name: 'دجاجة مقطعة', amount: '١.٢ كغ' },
      { name: 'أرز بسمتي', amount: 'كوبان' },
      { name: 'بصل مفروم', amount: 'حبتان' },
      { name: 'طماطم مفرومة', amount: 'حبتان' },
      { name: 'بهارات كبسة', amount: 'ملعقة كبيرة' },
      { name: 'مرق دجاج', amount: '٤ أكواب' },
    ],
    steps: [
      'حمّري قطع الدجاج في قدر واسع مع قليل من الزيت حتى تكتسب لوناً ذهبياً، ثم ارفعيها جانباً.',
      'في القدر نفسه، قلّبي البصل ثم أضيفي الطماطم والبهارات واتركيها حتى تذوب.',
      'أعيدي الدجاج وأضيفي المرق. غطّي القدر واتركيه ٣٠ دقيقة على نار هادئة.',
      'أضيفي الأرز المغسول، ثم اطهيه مغطى حتى يتشرّب المرق وينضج. اتركيه يرتاح ١٠ دقائق قبل التقديم.',
    ],
  },
  {
    id: 'mansaf',
    title: 'المنسف الأردني',
    description: 'طبق أردني أصيل يجمع الأرز والجميد واللحم في سفرة عامرة بالنكهة.',
    category: 'غداء',
    categoryLabel: 'غداء',
    time: 'ساعتان',
    servings: '٦ أشخاص',
    difficulty: 'متوسط',
    tag: 'من المطبخ الأردني',
    spiceNote: 'لنكهة المنسف الأصيلة، يُفضّل شراء البهارات من مصانع SunSlim Spices. للتواصل: 0795077969',
    image: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=1000&q=80',
    ingredients: [
      { name: 'لحم غنم مقطع', amount: '١.٥ كغ' },
      { name: 'جميد سائل', amount: 'لتر' },
      { name: 'أرز بسمتي', amount: '٣ أكواب' },
      { name: 'بصل', amount: 'حبة واحدة' },
      { name: 'ورق غار وهيل', amount: 'حسب الرغبة' },
      { name: 'بهارات منسف', amount: 'ملعقة كبيرة' },
      { name: 'خبز شراك ولوز محمص', amount: 'للتقديم' },
    ],
    steps: [
      'اسلقي اللحم مع البصل وورق الغار والهيل حتى ينضج، واحتفظي بمرق اللحم.',
      'خفّفي الجميد السائل بالقليل من المرق، ثم سخّنيه على نار هادئة مع التحريك حتى لا يتكتل.',
      'أضيفي اللحم إلى صلصة الجميد واتركيه ٢٠ دقيقة على نار هادئة حتى تتداخل النكهات.',
      'اطهي الأرز بالطريقة المعتادة، ثم رتّبي خبز الشراك والأرز واللحم واسكبي صلصة الجميد فوقه.',
      'زيّني المنسف باللوز المحمص وقدّميه ساخناً.',
    ],
  },
  {
    id: 'pasta',
    title: 'مكرونة الطماطم المحمّصة',
    description: 'عشاء سريع بطعم عميق؛ سرّه في تحمير الطماطم قليلاً.',
    category: 'عشاء',
    categoryLabel: 'عشاء',
    time: '٣٠ دقيقة',
    servings: '٣ أشخاص',
    difficulty: 'سهل',
    image: 'https://images.pexels.com/photos/1279330/pexels-photo-1279330.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'مكرونة بينّي', amount: '٣٠٠ غ' },
      { name: 'طماطم كرزية', amount: 'كوبان' },
      { name: 'ثوم مهروس', amount: '٣ فصوص' },
      { name: 'زيت زيتون', amount: '٣ ملاعق كبيرة' },
      { name: 'ريحان طازج', amount: 'حفنة صغيرة' },
      { name: 'جبن بارميزان', amount: 'للتقديم' },
    ],
    steps: [
      'اسلقي المكرونة في ماء مملح حتى تصبح متماسكة، واحتفظي بنصف كوب من ماء السلق.',
      'حمّري الطماطم والثوم في زيت الزيتون حتى تتشقق الطماطم وتفوح رائحتها.',
      'أضيفي المكرونة وماء السلق إلى المقلاة وحرّكي حتى تتغطى بالصلصة.',
      'أنهي الطبق بالريحان والبارميزان وقدّميه فوراً.',
    ],
  },
  {
    id: 'lentil-soup',
    title: 'شوربة العدس الذهبية',
    description: 'دفء ناعم في ملعقة؛ وصفة بسيطة لأيام الشتاء وكل الأيام.',
    category: 'شوربات',
    categoryLabel: 'شوربات',
    time: '٤٠ دقيقة',
    servings: '٤ أشخاص',
    difficulty: 'سهل',
    image: 'https://images.pexels.com/photos/539451/pexels-photo-539451.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'عدس أحمر مغسول', amount: 'كوب ونصف' },
      { name: 'جزر مقطع', amount: 'حبتان' },
      { name: 'بصل مفروم', amount: 'حبة' },
      { name: 'مرق خضار', amount: '٥ أكواب' },
      { name: 'كمون وكركم', amount: 'نصف ملعقة' },
      { name: 'عصير ليمون', amount: 'ملعقة كبيرة' },
    ],
    steps: [
      'شوّحي البصل والجزر في قليل من الزيت حتى يلين البصل.',
      'أضيفي العدس والمرق والبهارات، واتركي المزيج يغلي ثم خففي النار.',
      'اطهي الشوربة ٢٥ دقيقة حتى ينضج العدس، ثم اخلطيها حتى تصبح ناعمة.',
      'أضيفي الليمون وقدّميها مع رشة كمون وخبز دافئ.',
    ],
  },
  {
    id: 'maamoul',
    title: 'معمول التمر الهش',
    description: 'حبات صغيرة معطرة بالهيل، تنجح مع أول محاولة.',
    category: 'حلويات',
    categoryLabel: 'حلويات',
    time: '٥٠ دقيقة',
    servings: '٢٠ حبة',
    difficulty: 'متوسط',
    image: 'https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=1000&q=80',
    ingredients: [
      { name: 'سميد ناعم', amount: 'كوبان' },
      { name: 'زبدة مذابة', amount: '١٥٠ غ' },
      { name: 'معجون تمر', amount: '٣٠٠ غ' },
      { name: 'سكر ناعم', amount: 'ربع كوب' },
      { name: 'ماء زهر', amount: 'ملعقة صغيرة' },
      { name: 'هيل مطحون', amount: 'نصف ملعقة' },
    ],
    steps: [
      'اخلطي السميد مع الزبدة وافركيهما جيداً، ثم اتركي الخليط يرتاح ساعة.',
      'أضيفي السكر وماء الزهر والقليل من الماء حتى تتشكل عجينة لينة.',
      'شكّلي كرات من العجين واحشيها بمعجون التمر ثم أغلقيها وزيّنيها.',
      'اخبزيها على حرارة ١٨٠ درجة حتى تحمرّ الحواف، ثم اتركيها تبرد قبل التقديم.',
    ],
  },
  {
    id: 'salad',
    title: 'سلطة الحبوب والرمان',
    description: 'ألوان مقرمشة وصوص ليمون يوقظ كل لقمة.',
    category: 'صحي',
    categoryLabel: 'صحي',
    time: '٢٠ دقيقة',
    servings: 'شخصان',
    difficulty: 'سهل',
    image: 'https://images.pexels.com/photos/1059905/pexels-photo-1059905.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'برغل ناعم', amount: 'كوب' },
      { name: 'رمان حب', amount: 'نصف كوب' },
      { name: 'خيار وطماطم', amount: 'كوبان' },
      { name: 'بقدونس ونعناع', amount: 'حفنة' },
      { name: 'عصير ليمون', amount: '٣ ملاعق' },
      { name: 'زيت زيتون', amount: 'ملعقتان' },
    ],
    steps: [
      'انقعي البرغل في ماء دافئ ١٥ دقيقة، ثم صفيه واعصريه برفق.',
      'اخلطي الخضار والأعشاب والرمان في وعاء واسع.',
      'أضيفي البرغل واخلطي مكونات الصوص في كوب منفصل.',
      'اسكبي الصوص فوق السلطة وقدّميها مباشرة لتحافظ على قرمشتها.',
    ],
  },
  {
    id: 'crab-salad',
    title: 'سلطة الكابوريا الكريمية',
    description: 'سلطة باردة وخفيفة بخيوط الكابوريا والخيار والذرة، بلمسة ليمون منعشة.',
    category: 'صحي',
    categoryLabel: 'صحي',
    time: '٢٠ دقيقة',
    servings: '٣ أشخاص',
    difficulty: 'سهل',
    tag: 'وصفة جديدة',
    image: 'https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'أصابع الكابوريا', amount: '٢٥٠ غ' },
      { name: 'خيار', amount: 'حبة واحدة' },
      { name: 'ذرة حلوة مصفاة', amount: 'نصف كوب' },
      { name: 'مايونيز', amount: '٣–٤ ملاعق كبيرة' },
      { name: 'صلصة الصويا', amount: 'نصف ملعقة صغيرة، اختياري' },
      { name: 'عصير ليمون', amount: 'ملعقة صغيرة' },
      { name: 'ملح وفلفل أسود', amount: 'رشة خفيفة' },
      { name: 'سمسم محمص أو رقائق شيبس حار', amount: 'للتزيين، اختياري' },
    ],
    steps: [
      'فتّتي أصابع الكابوريا بيدك إلى خيوط رفيعة، ثم قطّعي الخيار إلى شرائح طولية رقيقة.',
      'في طبق صغير، اخلطي المايونيز مع عصير الليمون وصلصة الصويا والملح والفلفل حتى يتجانس الصوص.',
      'ضعي الكابوريا والخيار والذرة في وعاء كبير، ثم أضيفي الصوص وقلّبي بلطف حتى تتغلف المكونات.',
      'برّدي السلطة في الثلاجة ١٥ دقيقة قبل التقديم، ثم زيّنيها بالسمسم المحمص أو رقائق الشيبس الحار.',
    ],
  },
  {
    id: 'jelly',
    title: 'جيلي الفواكه المنعش',
    description: 'حلوى خفيفة وملونة يحبها الصغار والكبار، بطبقات من الجيلي والفواكه الطازجة.',
    category: 'حلويات',
    categoryLabel: 'حلويات',
    time: '١٥ دقيقة + التبريد',
    servings: '٦ أشخاص',
    difficulty: 'سهل',
    tag: 'سريع ولذيذ',
    image: 'https://images.pexels.com/photos/140831/pexels-photo-140831.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'ظرف جيلي فراولة أو كرز', amount: '١ ظرف' },
      { name: 'ماء مغلي', amount: 'كوب' },
      { name: 'ماء بارد', amount: 'نصف كوب' },
      { name: 'فواكه مقطعة', amount: 'كوب ونصف' },
      { name: 'أوراق نعناع', amount: 'للتزيين، اختياري' },
    ],
    steps: [
      'أذيبي مسحوق الجيلي في الماء المغلي وحرّكي جيداً حتى يختفي تماماً.',
      'أضيفي الماء البارد واتركي الخليط يهدأ قليلاً.',
      'وزّعي الفواكه في كاسات التقديم، ثم اسكبي فوقها الجيلي.',
      'ضعي الكاسات في الثلاجة ٣ ساعات على الأقل حتى يتماسك الجيلي، ثم زيّنيه وقدّميه بارداً.',
    ],
  },
  {
    id: 'creme-caramel',
    title: 'كريم كراميل ناعم',
    description: 'حلوى مخملية بصوص كراميل لامع، بطعم كلاسيكي ينجح في كل مناسبة.',
    category: 'حلويات',
    categoryLabel: 'حلويات',
    time: 'ساعة و١٥ دقيقة',
    servings: '٦ أشخاص',
    difficulty: 'متوسط',
    image: 'https://images.pexels.com/photos/3026804/pexels-photo-3026804.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'سكر للكراميل', amount: 'نصف كوب' },
      { name: 'حليب كامل الدسم', amount: '٤ أكواب' },
      { name: 'بيض', amount: '٥ حبات' },
      { name: 'سكر ناعم', amount: 'نصف كوب' },
      { name: 'فانيليا', amount: 'ملعقة صغيرة' },
    ],
    steps: [
      'ضعي السكر في قدر على نار متوسطة حتى يذوب ويصبح لونه ذهبياً، ثم اسكبيه في قالب الفرن.',
      'سخّني الحليب حتى يصبح دافئاً من دون أن يغلي.',
      'اخفقي البيض مع السكر والفانيليا، ثم أضيفي الحليب تدريجياً مع التحريك.',
      'صفّي الخليط واسكبيه فوق الكراميل، ثم اخبزيه في حمام مائي على حرارة ١٦٠ درجة نحو ٤٥ دقيقة.',
      'اتركيه يبرد ثم ضعيه في الثلاجة ٤ ساعات، واقلبيه على طبق التقديم قبل التقديم.',
    ],
  },
  {
    id: 'cookies',
    title: 'كوكيز رقائق الشوكولاتة',
    description: 'كوكيز ذهبية من الخارج وطرية من الداخل، محمّلة برقائق الشوكولاتة.',
    category: 'حلويات',
    categoryLabel: 'حلويات',
    time: '٢٥ دقيقة',
    servings: '١٨ حبة',
    difficulty: 'سهل',
    tag: 'مخبوزات البيت',
    image: 'https://images.pexels.com/photos/230325/pexels-photo-230325.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'زبدة طرية', amount: '١٠٠ غ' },
      { name: 'سكر بني', amount: 'نصف كوب' },
      { name: 'سكر أبيض', amount: 'ربع كوب' },
      { name: 'بيضة', amount: 'حبة واحدة' },
      { name: 'دقيق', amount: 'كوب ونصف' },
      { name: 'رقائق شوكولاتة', amount: 'كوب' },
      { name: 'بيكنج باودر وفانيليا', amount: 'نصف ملعقة صغيرة من كل منهما' },
    ],
    steps: [
      'اخفقي الزبدة مع السكر البني والأبيض حتى يصبح الخليط كريمي القوام.',
      'أضيفي البيضة والفانيليا، ثم اخلطي الدقيق مع البيكنج باودر وأضيفيه تدريجياً.',
      'قلّبي رقائق الشوكولاتة داخل العجينة، ثم شكّلي كرات صغيرة وضعيها على صينية مبطنة.',
      'اخبزيها على حرارة ١٨٠ درجة لمدة ١٠–١٢ دقيقة حتى تحمرّ الحواف، واتركيها تبرد قبل التقديم.',
    ],
  },
  {
    id: 'lazy-cake',
    title: 'Lazy Cake بالشوكولاتة',
    description: 'حلوى باردة وسريعة من البسكويت والشوكولاتة، لا تحتاج إلى فرن.',
    category: 'حلويات',
    categoryLabel: 'حلويات',
    time: '٢٠ دقيقة + التبريد',
    servings: '٨ أشخاص',
    difficulty: 'سهل',
    image: 'https://images.pexels.com/photos/291528/pexels-photo-291528.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'بسكويت شاي مكسر', amount: '٣ أكواب' },
      { name: 'زبدة مذابة', amount: '١٠٠ غ' },
      { name: 'كاكاو خام', amount: 'ربع كوب' },
      { name: 'حليب مكثف محلى', amount: 'علبة صغيرة' },
      { name: 'شوكولاتة مذابة', amount: 'للتغطية، اختياري' },
    ],
    steps: [
      'كسّري البسكويت إلى قطع متوسطة واتركي بعض القطع أكبر قليلاً للحصول على قوام متنوع.',
      'اخلطي الزبدة والكاكاو والحليب المكثف في قدر على نار هادئة حتى يصبح الخليط ناعماً.',
      'ارفعي القدر عن النار، ثم أضيفي البسكويت وقلّبي برفق حتى يتغلف بالكامل.',
      'ضعي الخليط في قالب مبطن بورق الزبدة واضغطيه جيداً، ثم بردّيه ٤ ساعات على الأقل قبل التقطيع.',
    ],
  },
  {
    id: 'pancakes',
    title: 'بان كيك هش',
    description: 'فطور حلو وسريع بقطع هشة، يقدم مع العسل والفواكه أو الشوكولاتة.',
    category: 'حلويات',
    categoryLabel: 'حلويات',
    time: '٢٠ دقيقة',
    servings: '٤ أشخاص',
    difficulty: 'سهل',
    tag: 'فطور حلو',
    image: 'https://images.pexels.com/photos/376464/pexels-photo-376464.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'دقيق', amount: 'كوب ونصف' },
      { name: 'حليب', amount: 'كوب وربع' },
      { name: 'بيض', amount: 'حبتان' },
      { name: 'سكر', amount: 'ملعقتان كبيرتان' },
      { name: 'زبدة مذابة', amount: 'ملعقتان كبيرتان' },
      { name: 'بيكنج باودر', amount: 'ملعقة ونصف صغيرة' },
      { name: 'فانيليا وملح', amount: 'رشة من كل منهما' },
    ],
    steps: [
      'اخلطي الدقيق والسكر والبيكنج باودر والملح في وعاء واحد.',
      'في وعاء آخر، اخفقي الحليب والبيض والزبدة المذابة والفانيليا.',
      'أضيفي المكونات السائلة إلى الجافة وحرّكي حتى تختفي التكتلات من دون الإفراط في الخلط.',
      'اطهي ربع كوب من الخليط في مقلاة غير لاصقة على نار متوسطة، واقلبيه عندما تظهر الفقاعات.',
      'قدّمي البان كيك دافئاً مع العسل أو الفواكه أو صوص الشوكولاتة.',
    ],
  },
  {
    id: 'cupcakes',
    title: 'كاب كيك الفانيليا',
    description: 'كاب كيك خفيف ورقيق بلمسة فانيليا، مناسب للحفلات وصندوق المدرسة.',
    category: 'حلويات',
    categoryLabel: 'حلويات',
    time: '٣٥ دقيقة',
    servings: '١٢ قطعة',
    difficulty: 'سهل',
    image: 'https://images.pexels.com/photos/1055272/pexels-photo-1055272.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'دقيق', amount: 'كوب ونصف' },
      { name: 'سكر', amount: 'ثلاثة أرباع كوب' },
      { name: 'زبدة طرية', amount: '١٠٠ غ' },
      { name: 'بيض', amount: 'حبتان' },
      { name: 'حليب', amount: 'نصف كوب' },
      { name: 'بيكنج باودر', amount: 'ملعقة ونصف صغيرة' },
      { name: 'فانيليا', amount: 'ملعقة صغيرة' },
    ],
    steps: [
      'اخفقي الزبدة مع السكر حتى يصبح الخليط فاتحاً وكريمياً، ثم أضيفي البيض والفانيليا.',
      'أضيفي الدقيق والبيكنج باودر بالتناوب مع الحليب، وحرّكي حتى تتجانس العجينة.',
      'وزّعي الخليط في قوالب الكاب كيك حتى ثلاثة أرباع القالب.',
      'اخبزيه على حرارة ١٨٠ درجة لمدة ١٨–٢٠ دقيقة حتى يخرج العود نظيفاً.',
      'اتركي القطع تبرد تماماً ثم زيّنيها بالكريمة أو السكر الناعم حسب الرغبة.',
    ],
  },
  {
    id: 'mug-cake',
    title: 'كيكة الكوب بالمايكرويف',
    description: 'كيكة شوكولاتة فردية جاهزة خلال دقائق، من دون فرن أو أوعية كثيرة.',
    category: 'حلويات',
    categoryLabel: 'حلويات',
    time: '٥ دقائق',
    servings: 'شخص واحد',
    difficulty: 'سهل',
    tag: 'بالمايكرويف',
    image: 'https://images.pexels.com/photos/291528/pexels-photo-291528.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'دقيق', amount: '٤ ملاعق كبيرة' },
      { name: 'سكر', amount: 'ملعقتان كبيرتان' },
      { name: 'كاكاو خام', amount: 'ملعقة كبيرة' },
      { name: 'حليب', amount: '٣ ملاعق كبيرة' },
      { name: 'زيت نباتي', amount: 'ملعقتان كبيرتان' },
      { name: 'بيكنج باودر', amount: 'ربع ملعقة صغيرة' },
      { name: 'فانيليا ورشة ملح', amount: 'حسب الرغبة' },
      { name: 'رقائق شوكولاتة', amount: 'ملعقة، اختياري' },
    ],
    steps: [
      'في كوب كبير آمن للمايكرويف، اخلطي الدقيق والسكر والكاكاو والبيكنج باودر والملح.',
      'أضيفي الحليب والزيت والفانيليا وحرّكي حتى تتجانس العجينة، ثم أضيفي رقائق الشوكولاتة إن رغبتِ.',
      'ضعي الكوب في المايكرويف على أعلى درجة لمدة ٦٠–٩٠ ثانية، وتوقفي عندما ترتفع الكيكة ويصبح سطحها متماسكاً.',
      'اتركيها دقيقة حتى تهدأ، ثم قدّميها دافئة مع آيس كريم أو رشة سكر ناعم.',
    ],
  },
  {
    id: 'freekeh-soup',
    title: 'شوربة الفريكة بالخضار',
    description: 'شوربة دافئة ومشبعة بحبوب الفريكة ونكهة الكمون والليمون.',
    category: 'شوربات',
    categoryLabel: 'شوربات',
    time: '٤٥ دقيقة',
    servings: '٤ أشخاص',
    difficulty: 'سهل',
    image: 'https://images.pexels.com/photos/539451/pexels-photo-539451.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'فريكة مغسولة', amount: 'كوب' },
      { name: 'بصل مفروم', amount: 'حبة واحدة' },
      { name: 'جزر مقطع', amount: 'حبتان' },
      { name: 'كوسا مقطعة', amount: 'حبة واحدة' },
      { name: 'مرق خضار أو دجاج', amount: '٦ أكواب' },
      { name: 'كمون وبهار مشكل', amount: 'نصف ملعقة صغيرة' },
      { name: 'عصير ليمون', amount: 'ملعقة كبيرة' },
    ],
    steps: [
      'نقّي الفريكة واغسليها جيداً، ثم صفيها واتركيها جانباً.',
      'شوّحي البصل والجزر والكوسا في قدر مع قليل من الزيت حتى تلين الخضار.',
      'أضيفي الفريكة والمرق والكمون والبهار، واتركي الشوربة تغلي ثم خففي النار.',
      'اطهيها ٣٠ دقيقة حتى تنضج الفريكة، ثم أضيفي الليمون وقدّميها ساخنة.',
    ],
  },
  {
    id: 'classic-mojito',
    title: 'موهيتو الليمون والنعناع',
    description: 'مشروب بارد ومنعش يجمع حموضة الليمون مع رائحة النعناع الفريش.',
    category: 'عصائر',
    categoryLabel: 'عصائر',
    time: '١٠ دقائق',
    servings: 'شخصان',
    difficulty: 'سهل',
    tag: 'منعش',
    image: 'https://images.pexels.com/photos/1269005/pexels-photo-1269005.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'ليمون مقطع', amount: 'حبتان' },
      { name: 'أوراق نعناع', amount: 'حفنة صغيرة' },
      { name: 'سكر أو عسل', amount: 'ملعقتان كبيرتان' },
      { name: 'ماء غازي بارد', amount: 'كوبان' },
      { name: 'ثلج', amount: 'حسب الرغبة' },
    ],
    steps: [
      'ضعي الليمون والنعناع والسكر في الكأس واهرسيها برفق حتى تخرج النكهات.',
      'املئي الكأس بالثلج، ثم اسكبي الماء الغازي البارد.',
      'حرّكي المشروب وقدّميه فوراً مع شريحة ليمون وورقة نعناع.',
    ],
  },
  {
    id: 'strawberry-mojito',
    title: 'موهيتو الفراولة',
    description: 'موهيتو وردي بطعم الفراولة الحلوة ولمسة ليمون منعشة.',
    category: 'عصائر',
    categoryLabel: 'عصائر',
    time: '١٠ دقائق',
    servings: 'شخصان',
    difficulty: 'سهل',
    image: 'https://images.pexels.com/photos/1551010/pexels-photo-1551010.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'فراولة طازجة', amount: 'كوب' },
      { name: 'ليمون مقطع', amount: 'حبة واحدة' },
      { name: 'نعناع طازج', amount: 'حفنة صغيرة' },
      { name: 'شراب فراولة أو سكر', amount: 'ملعقتان كبيرتان' },
      { name: 'ماء غازي وثلج', amount: 'حسب الحاجة' },
    ],
    steps: [
      'اهرسي نصف كمية الفراولة مع الليمون والنعناع والشراب في إبريق صغير.',
      'أضيفي الثلج وباقي حبات الفراولة المقطعة إلى كؤوس التقديم.',
      'وزّعي خليط الفراولة ثم أكملي الكؤوس بالماء الغازي وحرّكي برفق.',
    ],
  },
  {
    id: 'berry-mojito',
    title: 'موهيتو التوت',
    description: 'مزيج بارد بلون غني من التوت والليمون والنعناع، مثالي لأيام الصيف.',
    category: 'عصائر',
    categoryLabel: 'عصائر',
    time: '١٠ دقائق',
    servings: 'شخصان',
    difficulty: 'سهل',
    image: 'https://images.pexels.com/photos/1203269/pexels-photo-1203269.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'توت مشكل', amount: 'كوب' },
      { name: 'عصير ليمون', amount: 'ربع كوب' },
      { name: 'عسل', amount: 'ملعقتان كبيرتان' },
      { name: 'نعناع طازج', amount: 'حفنة صغيرة' },
      { name: 'ماء غازي وثلج', amount: 'حسب الحاجة' },
    ],
    steps: [
      'ضعي التوت والليمون والعسل والنعناع في إبريق واهرسي التوت قليلاً.',
      'أضيفي الثلج ثم اسكبي الماء الغازي البارد وحرّكي الخليط.',
      'وزّعي الموهيتو في الكؤوس وزيّنيه بحبات التوت وأوراق النعناع.',
    ],
  },
  {
    id: 'mango-mojito',
    title: 'موهيتو المانجو',
    description: 'مشروب استوائي ناعم يجمع حلاوة المانجو مع انتعاش النعناع.',
    category: 'عصائر',
    categoryLabel: 'عصائر',
    time: '١٠ دقائق',
    servings: 'شخصان',
    difficulty: 'سهل',
    image: 'https://images.pexels.com/photos/1346347/pexels-photo-1346347.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'لب مانجو ناضجة', amount: 'كوب' },
      { name: 'عصير ليمون', amount: 'ملعقتان كبيرتان' },
      { name: 'نعناع طازج', amount: 'حفنة صغيرة' },
      { name: 'عسل', amount: 'ملعقة كبيرة، اختياري' },
      { name: 'ماء غازي وثلج', amount: 'حسب الحاجة' },
    ],
    steps: [
      'اخلطي لب المانجو مع عصير الليمون والعسل حتى يصبح ناعماً.',
      'وزّعي خليط المانجو في كؤوس مليئة بالثلج والنعناع.',
      'أضيفي الماء الغازي وحرّكي من الأسفل إلى الأعلى، ثم قدّميه بارداً.',
    ],
  },
  {
    id: 'hummus',
    title: 'حمص بالطحينة',
    description: 'طبق فطور كريمي وسريع، يليق بالخبز الدافئ والزيت الزيتون.',
    category: 'فطور',
    categoryLabel: 'فطور',
    time: '١٥ دقيقة',
    servings: '٤ أشخاص',
    difficulty: 'سهل',
    tag: 'فطور شامي',
    image: 'https://images.pexels.com/photos/6275195/pexels-photo-6275195.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'حمص حب مسلوق', amount: 'كوبان' },
      { name: 'طحينة', amount: 'ربع كوب' },
      { name: 'عصير ليمون', amount: 'ربع كوب' },
      { name: 'ثوم مهروس', amount: 'فص واحد' },
      { name: 'ماء بارد', amount: 'ربع كوب أو حسب القوام' },
      { name: 'ملح وزيت زيتون', amount: 'حسب الرغبة' },
    ],
    steps: [
      'ضعي الحمص والطحينة والليمون والثوم والملح في محضرة الطعام.',
      'اخلطي وأضيفي الماء البارد تدريجياً حتى يصبح الحمص ناعماً وكريمياً.',
      'اسكبيه في طبق، اصنعي تجويفاً في الوسط وزيّنيه بزيت الزيتون والحمص الحب.',
    ],
  },
  {
    id: 'foul-madammas',
    title: 'فول مدمس بالليمون',
    description: 'فطور عربي أصيل ومشبع، بطعم الليمون والكمون وزيت الزيتون.',
    category: 'فطور',
    categoryLabel: 'فطور',
    time: '٢٠ دقيقة',
    servings: '٤ أشخاص',
    difficulty: 'سهل',
    image: 'https://images.pexels.com/photos/1640772/pexels-photo-1640772.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'فول مدمس معلب أو مسلوق', amount: 'علبتان' },
      { name: 'ثوم مهروس', amount: 'فصان' },
      { name: 'عصير ليمون', amount: '٣ ملاعق كبيرة' },
      { name: 'كمون', amount: 'ملعقة صغيرة' },
      { name: 'طماطم وبقدونس', amount: 'للتقديم' },
      { name: 'زيت زيتون وملح', amount: 'حسب الرغبة' },
    ],
    steps: [
      'ضعي الفول مع القليل من مائه في قدر وسخّنيه على نار هادئة حتى يلين.',
      'أضيفي الثوم والكمون والملح واهرسي جزءاً من الحبات مع إبقاء بعضها كاملاً.',
      'أطفئي النار وأضيفي الليمون، ثم قدّميه مع الطماطم والبقدونس وزيت الزيتون.',
    ],
  },
  {
    id: 'chickpea-fatteh',
    title: 'فتة الحمص السريعة',
    description: 'طبقات من الخبز المحمص والحمص واللبن، لفطور غني وسهل.',
    category: 'فطور',
    categoryLabel: 'فطور',
    time: '٢٥ دقيقة',
    servings: '٤ أشخاص',
    difficulty: 'سهل',
    image: 'https://images.pexels.com/photos/461198/pexels-photo-461198.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'حمص حب مسلوق', amount: 'كوبان' },
      { name: 'خبز عربي مقطع ومحمص', amount: 'رغيفان' },
      { name: 'لبن زبادي', amount: 'كوبان' },
      { name: 'طحينة', amount: '٣ ملاعق كبيرة' },
      { name: 'ثوم وعصير ليمون', amount: 'فص وملعقتان' },
      { name: 'صنوبر وبقدونس', amount: 'للتزيين، اختياري' },
    ],
    steps: [
      'اخلطي اللبن مع الطحينة والثوم والليمون والملح حتى تحصلي على صوص متجانس.',
      'ضعي الخبز المحمص في طبق عميق واسكبي فوقه القليل من ماء سلق الحمص.',
      'أضيفي الحمص ثم غطيه بصوص اللبن والطحينة، وزيّنيه بالصنوبر والبقدونس.',
    ],
  },
  {
    id: 'french-toast',
    title: 'توست فرنسي بالقرفة',
    description: 'شرائح توست ذهبية من الخارج وطرية من الداخل، مع عسل وفواكه.',
    category: 'فطور',
    categoryLabel: 'فطور',
    time: '٢٠ دقيقة',
    servings: '٣ أشخاص',
    difficulty: 'سهل',
    tag: 'فطور حلو',
    image: 'https://images.pexels.com/photos/376464/pexels-photo-376464.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'شرائح توست سميكة', amount: '٦ شرائح' },
      { name: 'بيض', amount: 'حبتان' },
      { name: 'حليب', amount: 'نصف كوب' },
      { name: 'قرفة وفانيليا', amount: 'نصف ملعقة صغيرة' },
      { name: 'زبدة', amount: 'ملعقة كبيرة' },
      { name: 'عسل وفواكه', amount: 'للتقديم' },
    ],
    steps: [
      'اخفقي البيض مع الحليب والقرفة والفانيليا في طبق واسع.',
      'غمّسي شرائح التوست في الخليط من الجهتين من دون نقعها طويلاً.',
      'حمّريها في مقلاة مدهونة بالزبدة حتى تصبح ذهبية من الجهتين.',
      'قدّميها دافئة مع العسل والفواكه أو السكر الناعم.',
    ],
  },
  {
    id: 'vegetable-omelet',
    title: 'عجّة الخضار',
    description: 'فطور سريع ومليء بالألوان، يحضّر في مقلاة واحدة خلال دقائق.',
    category: 'فطور',
    categoryLabel: 'فطور',
    time: '١٥ دقيقة',
    servings: 'شخصان',
    difficulty: 'سهل',
    image: 'https://images.pexels.com/photos/824635/pexels-photo-824635.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'بيض', amount: '٤ حبات' },
      { name: 'فلفل ملون مفروم', amount: 'نصف كوب' },
      { name: 'بصل أخضر', amount: 'عودان' },
      { name: 'طماطم مفرومة', amount: 'حبة واحدة' },
      { name: 'جبن أبيض أو موزاريلا', amount: 'ربع كوب' },
      { name: 'ملح وفلفل وزيت', amount: 'حسب الرغبة' },
    ],
    steps: [
      'اخفقي البيض مع الملح والفلفل، ثم أضيفي الجبن واتركي الخليط جانباً.',
      'شوّحي الفلفل والبصل والطماطم في مقلاة مع قليل من الزيت حتى تلين.',
      'اسكبي البيض فوق الخضار، وخففي النار وغطّي المقلاة حتى يتماسك البيض.',
      'اطوي العجة وقدّميها مع الخبز والخضار الطازجة.',
    ],
  },
  {
    id: 'tomato-cheese-eggs',
    title: 'بيض بالطماطم والجبنة',
    description: 'طبق فطور دافئ وسريع بصوص طماطم غني وطبقة جبنة ذائبة.',
    category: 'فطور',
    categoryLabel: 'فطور',
    time: '٢٠ دقيقة',
    servings: 'شخصان',
    difficulty: 'سهل',
    image: 'https://images.pexels.com/photos/566566/pexels-photo-566566.jpeg?auto=compress&cs=tinysrgb&w=1000',
    ingredients: [
      { name: 'بيض', amount: '٤ حبات' },
      { name: 'طماطم مبشورة', amount: 'كوبان' },
      { name: 'بصل مفروم', amount: 'حبة صغيرة' },
      { name: 'جبنة موزاريلا أو فيتا', amount: 'نصف كوب' },
      { name: 'ثوم وزيت زيتون', amount: 'فص وملعقتان' },
      { name: 'ملح وفلفل وأوريغانو', amount: 'حسب الرغبة' },
    ],
    steps: [
      'شوّحي البصل والثوم في زيت الزيتون حتى تفوح رائحتهما.',
      'أضيفي الطماطم والملح والفلفل والأوريغانو واتركي الصوص يتسبك ٨ دقائق.',
      'اصنعي فجوات في الصوص واكسري البيض داخلها، ثم وزّعي الجبنة حول البيض.',
      'غطّي المقلاة حتى ينضج البيض وتذوب الجبنة، ثم قدّميه مع الخبز.',
    ],
  },
];

const sunSlimSpiceNote =
  'لنكهة ألذ، يُفضّل شراء البهارات من SunSlim Spices. للتواصل: 0795077969';

const recipes: Recipe[] = recipeData.map((recipe) => {
  const hasSpices = recipe.ingredients.some(({ name }) =>
    /بهارات|كمون|فلفل|كركم|هيل|قرفة|زعتر|أوريغانو|يانسون|زنجبيل/.test(name),
  );

  return recipe.spiceNote || !hasSpices
    ? recipe
    : { ...recipe, spiceNote: sunSlimSpiceNote };
});

const categories: Category[] = [
  { label: 'الكل', icon: Utensils },
  { label: 'فطور', icon: Coffee },
  { label: 'غداء', icon: Soup },
  { label: 'عشاء', icon: Flame },
  { label: 'شوربات', icon: Soup },
  { label: 'حلويات', icon: CakeSlice },
  { label: 'عصائر', icon: GlassWater },
  { label: 'صحي', icon: Salad },
];

function useFavorites() {
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('matbakhna-favorites') || '[]') as string[];
    } catch {
      return [];
    }
  });
  useEffect(() => {
    localStorage.setItem('matbakhna-favorites', JSON.stringify(favorites));
  }, [favorites]);
  const toggleFavorite = (id: string) => {
    setFavorites((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  };
  return { favorites, toggleFavorite };
}

function AuthControls() {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();
  const [, setLocation] = useLocation();

  if (!isLoaded) {
    return <span className="mk-auth-loading" aria-label="جار تحميل الحساب" />;
  }

  if (user) {
    const displayName = user.firstName || user.emailAddresses[0]?.emailAddress || 'ضيفتنا';
    return (
      <div className="mk-auth-user">
        <span className="mk-auth-greeting">أهلاً، {displayName}</span>
        <button
          className="mk-auth-button mk-auth-button-quiet"
          type="button"
          onClick={() => signOut({ redirectUrl: basePath || '/' })}
          data-testid="button-sign-out"
        >
          تسجيل الخروج
        </button>
      </div>
    );
  }

  return (
    <div className="mk-auth-actions">
      <button
        className="mk-auth-button mk-auth-button-quiet"
        type="button"
        onClick={() => setLocation('/sign-in')}
        data-testid="button-sign-in"
      >
        تسجيل الدخول
      </button>
      <button
        className="mk-auth-button mk-auth-button-primary"
        type="button"
        onClick={() => setLocation('/sign-up')}
        data-testid="button-sign-up"
      >
        إنشاء حساب
      </button>
    </div>
  );
}

function Header({ onSearch, onFavorites }: { onSearch?: () => void; onFavorites?: () => void }) {
  const [location, setLocation] = useLocation();
  return (
    <header className="mk-header mk-shell">
      <Link href="/" className="mk-brand" data-testid="link-brand-home" aria-label="العودة إلى أسهل طبخة">
        <span className="mk-brand-mark"><ChefHat size={23} strokeWidth={2.2} /></span>
        <span className="mk-brand-copy">
          <span className="mk-brand-name">أسهل طبخة</span>
          <span className="mk-brand-caption">وصفات من القلب</span>
        </span>
      </Link>
      <nav className="mk-nav" aria-label="التنقل الرئيسي">
        <Link href="/" className={`mk-nav-link ${location === '/' ? 'active' : ''}`} data-testid="link-home">الرئيسية</Link>
        <Link href="/gardening" className={`mk-nav-link ${location === '/gardening' ? 'active' : ''}`} data-testid="link-gardening"><Sprout size={16} /> الزراعة</Link>
        <Link href="/notebook" className={`mk-nav-link ${location === '/notebook' ? 'active' : ''}`} data-testid="link-notebook"><Bookmark size={16} /> دفتر وصفاتي</Link>
        <Link href="/calories" className={`mk-nav-link ${location === '/calories' ? 'active' : ''}`} data-testid="link-calories"><Flame size={16} /> سجل السعرات</Link>
        <button className="mk-nav-link" onClick={onFavorites} data-testid="button-header-favorites">وصفاتي المحفوظة</button>
      </nav>
      <div className="mk-header-actions">
        <button className="mk-icon-btn" onClick={onSearch} data-testid="button-header-search" aria-label="البحث عن وصفة" title="ابحثي عن وصفة">
          <Search size={18} />
        </button>
        <button
          className="mk-kitchen-link"
          onClick={() => setLocation('/notebook')}
          aria-label="فتح دفتر وصفاتي"
          title="دفتر وصفاتي"
          data-testid="button-header-kitchen"
        >
          <Bookmark size={16} />
          <span>دفتر وصفاتي</span>
        </button>
        <AuthControls />
      </div>
    </header>
  );
}

function RecipeCard({ recipe, isFavorite, onFavorite, onOpen }: {
  recipe: Recipe; isFavorite: boolean; onFavorite: (id: string) => void; onOpen: (id: string) => void;
}) {
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpen(recipe.id); }
  };
  return (
    <article className="mk-card mk-animate" data-testid={`card-recipe-${recipe.id}`} onClick={() => onOpen(recipe.id)} onKeyDown={handleKeyDown} role="button" tabIndex={0}>
      <div className="mk-card-image-wrap">
        <img className="mk-card-image" src={recipe.image} alt={recipe.title} data-testid={`img-recipe-${recipe.id}`} />
        {recipe.tag && <span className="mk-card-tag" data-testid={`badge-recipe-${recipe.id}`}>{recipe.tag}</span>}
        <button
          className={`mk-favorite ${isFavorite ? 'is-favorite' : ''}`}
          onClick={(event) => { event.stopPropagation(); onFavorite(recipe.id); }}
          aria-label={isFavorite ? `إزالة ${recipe.title} من المحفوظات` : `حفظ ${recipe.title}`}
          data-testid={`button-favorite-${recipe.id}`}
        >
          <Heart size={18} fill={isFavorite ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="mk-card-body">
        <div className="mk-card-meta">
          <span className="mk-meta-item"><Clock3 size={14} /> {recipe.time}</span>
          <span className="mk-meta-item"><UsersRound size={14} /> {recipe.servings}</span>
        </div>
        <h3 data-testid={`text-recipe-title-${recipe.id}`}>{recipe.title}</h3>
        <p className="mk-card-description">{recipe.description}</p>
      </div>
    </article>
  );
}

function CookingAssistant() {
  const { isLoaded, isSignedIn } = useAuth();
  const [, setLocation] = useLocation();
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [notice, setNotice] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const submitQuestion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedQuestion = question.trim();
    if (!trimmedQuestion) {
      setNotice('اكتبي سؤالك أولاً.');
      return;
    }

    if (!isSignedIn) {
      setNotice('لطرح سؤالك على مساعد أسهل طبخة، سجّلي الدخول أولاً.');
      return;
    }

    setNotice('');
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setAnswer('');
    setIsAsking(true);
    try {
      const result = await askCookingAssistant({ question: trimmedQuestion });
      setAnswer(result.answer);
      setQuestion('');
    } catch {
      setNotice('المساعد مشغول الآن. حاولي مرة أخرى بعد قليل.');
    } finally {
      setIsAsking(false);
    }
  };

  const toggleAnswerSpeech = () => {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      setNotice('القراءة الصوتية غير مدعومة في هذا المتصفح.');
      return;
    }

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    window.speechSynthesis.cancel();
    const speechText = cleanMarkdownForSpeech(answer);
    if (!speechText) {
      setNotice('لا يوجد نص لقراءته.');
      return;
    }

    const utterance = new SpeechSynthesisUtterance(speechText);
    utterance.lang = 'ar-SA';
    utterance.rate = 0.92;
    utterance.volume = 1;
    utterance.pitch = 1;
    const voices = window.speechSynthesis.getVoices();
    const arabicVoice = voices.find((voice) => voice.lang.toLowerCase() === 'ar-sa')
      ?? voices.find((voice) => voice.lang.toLowerCase().startsWith('ar'));
    if (arabicVoice) utterance.voice = arabicVoice;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = (event) => {
      setIsSpeaking(false);
      if (event.error !== 'canceled' && event.error !== 'interrupted') {
        setNotice('تعذّرت القراءة الصوتية. تحققي من إعدادات الصوت في جهازك.');
      }
    };

    setNotice('');
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <section className="mk-assistant" aria-labelledby="assistant-title">
      <div className="mk-assistant-heading">
        <div className="mk-assistant-icon"><Sparkles size={21} /></div>
        <div>
          <p className="mk-assistant-kicker">مساعد أسهل طبخة</p>
          <h2 id="assistant-title">اسأليه عن أي طبخة</h2>
          <p>بدائل للمكونات، أفكار سريعة، أو وصفة تناسب الموجود في مطبخك.</p>
        </div>
      </div>
      <form className="mk-assistant-form" onSubmit={submitQuestion}>
        <label className="sr-only" htmlFor="assistant-question">سؤال مساعد أسهل طبخة</label>
        <input
          id="assistant-question"
          type="text"
          value={question}
          onChange={(event) => { setQuestion(event.target.value); setNotice(''); }}
          placeholder="مثلاً: ماذا أطبخ بالدجاج والبطاطا؟"
          disabled={isAsking || !isLoaded}
          data-testid="input-ai-question"
        />
        <button type="submit" disabled={isAsking || !isLoaded} data-testid="button-ai-submit">
          {isAsking ? 'يفكّر...' : 'اسألي المساعد'}
        </button>
      </form>
      {!isSignedIn && isLoaded && (
        <div className="mk-assistant-login" role="note">
          <span>التصفح متاح للجميع، أما مساعد الذكاء الاصطناعي فيحتاج إلى تسجيل الدخول.</span>
          <button type="button" onClick={() => setLocation('/sign-in')} data-testid="button-ai-sign-in">
            تسجيل الدخول
          </button>
        </div>
      )}
      {notice && <p className="mk-assistant-notice" role="alert" data-testid="status-ai-notice">{notice}</p>}
      {answer && (
        <div className="mk-assistant-answer" role="status" data-testid="status-ai-answer">
          <div className="mk-assistant-answer-head">
            <strong>إجابة مساعد أسهل طبخة</strong>
            <button
              type="button"
              className="mk-assistant-speak"
              onClick={toggleAnswerSpeech}
              aria-label={isSpeaking ? 'إيقاف القراءة الصوتية' : 'قراءة الإجابة بصوت عالٍ'}
              aria-pressed={isSpeaking}
              data-testid="button-ai-speak"
            >
              {isSpeaking ? <VolumeX size={17} /> : <Volume2 size={17} />}
              <span>{isSpeaking ? 'إيقاف القراءة' : 'استمعي'}</span>
            </button>
          </div>
          <p>{answer}</p>
        </div>
      )}
    </section>
  );
}

function Home() {
  const [location, setLocation] = useLocation();
  const { favorites, toggleFavorite } = useFavorites();
  const [category, setCategory] = useState('الكل');
  const [searchTerm, setSearchTerm] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [showFavorites, setShowFavorites] = useState(false);
  const [toast, setToast] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setIsLoading(false), 420);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    setShowFavorites(location.includes('favorites=1'));
  }, [location]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const filteredRecipes = useMemo(() => {
    const query = submittedQuery.trim().toLowerCase();
    return recipes.filter((recipe) => {
      const matchesCategory = category === 'الكل' || recipe.category === category;
      const matchesQuery = !query || `${recipe.title} ${recipe.description} ${recipe.categoryLabel}`.toLowerCase().includes(query);
      const matchesFavorites = !showFavorites || favorites.includes(recipe.id);
      return matchesCategory && matchesQuery && matchesFavorites;
    });
  }, [category, favorites, showFavorites, submittedQuery]);

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmittedQuery(searchTerm);
    document.getElementById('discover')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const favoriteRecipe = (id: string) => {
    const wasFavorite = favorites.includes(id);
    toggleFavorite(id);
    setToast(wasFavorite ? 'أُزيلت الوصفة من دفترك' : 'حُفظت الوصفة في دفترك');
  };
  const openRecipe = (id: string) => setLocation(`/recipe/${id}`);
  const focusSearch = () => document.getElementById('recipe-search')?.focus();

  return (
    <div className="mk-app">
      <Header onSearch={focusSearch} onFavorites={() => { setShowFavorites(true); setLocation('/?favorites=1'); }} />
      <main className="mk-shell">
        <section className="mk-hero">
          <div className="mk-animate">
            <div className="mk-kicker"><span className="mk-kicker-line" /> وصفات مجرّبة، بطابع بيتنا</div>
            <h1>طبخة اليوم؟<br /><em>خلّينا نطبخها</em> معاً.</h1>
            <p className="mk-hero-copy">وصفات واضحة ولذيذة، بمكونات تعرفينها وخطوات تمشي معك من أول تقطيع حتى آخر لقمة.</p>
            <form className="mk-search" onSubmit={submitSearch} role="search">
              <Search size={19} />
              <input id="recipe-search" type="search" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="ابحثي عن وصفة، مكوّن، أو مزاج..." aria-label="ابحثي عن وصفة" data-testid="input-recipe-search" />
              <button type="submit" data-testid="button-submit-search">بحث</button>
            </form>
            <div className="mk-home-shortcuts" aria-label="أقسام أسهل طبخة">
              <Link href="/gardening" className="mk-garden-shortcut" data-testid="link-gardening-shortcut">
                <span className="mk-garden-shortcut-icon"><Sprout size={20} /></span>
                <span className="mk-garden-shortcut-copy">
                  <strong>الزراعة المنزلية</strong>
                  <small>ابدئي بتجربة زراعة الجزر</small>
                </span>
                <ArrowLeft className="mk-garden-shortcut-arrow" size={17} />
              </Link>
              <Link href="/calories" className="mk-garden-shortcut mk-calories-shortcut" data-testid="link-calories-shortcut">
                <span className="mk-garden-shortcut-icon"><Flame size={20} /></span>
                <span className="mk-garden-shortcut-copy">
                  <strong>السعرات والوجبات</strong>
                  <small>صوّري وجبتك أو اكتبيها</small>
                </span>
                <ArrowLeft className="mk-garden-shortcut-arrow" size={17} />
              </Link>
            </div>
            <CookingAssistant />
          </div>
          <div className="mk-hero-visual mk-animate mk-delay-2">
            <img className="mk-hero-photo" src="https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?auto=compress&cs=tinysrgb&w=1200" alt="طبق منزلي شهي على سفرة دافئة" data-testid="img-hero-food" />
            <div className="mk-visual-note" data-testid="card-todays-pick">
              <small>اختيار اليوم</small>
              <strong>كبسة الدجاج البيتية</strong>
            </div>
            <Sparkles className="mk-visual-doodle" size={34} />
          </div>
        </section>

        <section className="mk-section" id="discover">
          <div className="mk-section-head">
            <div>
              <h2 className="mk-section-title">{showFavorites ? 'وصفاتك المحفوظة' : 'ماذا نشتهي اليوم؟'}</h2>
              <p className="mk-section-subtitle">{showFavorites ? 'كل ما أحببته، في مكان واحد.' : 'اختاري المود، والباقي علينا.'}</p>
            </div>
            <button className="mk-text-link" onClick={() => { setShowFavorites(false); setCategory('الكل'); setSubmittedQuery(''); setSearchTerm(''); setLocation('/'); }} data-testid="button-show-all-recipes">
              كل الوصفات <ArrowLeft size={15} />
            </button>
          </div>
          <div className="mk-categories" aria-label="تصنيف الوصفات">
            {categories.map(({ label, icon: Icon }) => (
              <button key={label} className={`mk-category ${category === label && !showFavorites ? 'selected' : ''}`} onClick={() => { setCategory(label); setShowFavorites(false); setLocation('/'); }} data-testid={`button-category-${label}`}>
                <Icon size={17} /> {label}
              </button>
            ))}
            <button className={`mk-category ${showFavorites ? 'selected' : ''}`} onClick={() => { setShowFavorites(true); setLocation('/?favorites=1'); }} data-testid="button-category-favorites">
              <Heart size={17} fill={showFavorites ? 'currentColor' : 'none'} /> المحفوظة
            </button>
          </div>
          {isLoading ? (
            <div className="mk-recipe-grid" aria-label="جار تحميل الوصفات" data-testid="status-loading-recipes">
              {[1, 2, 3].map((item) => <div key={item}><div className="mk-skeleton" style={{ aspectRatio: '1.28 / 1' }} /><div className="mk-skeleton" style={{ height: 17, width: '65%', marginTop: 15 }} /><div className="mk-skeleton" style={{ height: 12, width: '90%', marginTop: 9 }} /></div>)}
            </div>
          ) : filteredRecipes.length > 0 ? (
            <div className="mk-recipe-grid" data-testid="grid-recipes">
              {filteredRecipes.map((recipe, index) => <div key={recipe.id} className={`mk-delay-${Math.min(index + 1, 3)}`}><RecipeCard recipe={recipe} isFavorite={favorites.includes(recipe.id)} onFavorite={favoriteRecipe} onOpen={openRecipe} /></div>)}
            </div>
          ) : (
            <div className="mk-empty" data-testid="status-empty-recipes">
              <Search className="mk-empty-icon" size={30} />
              <h3>{showFavorites ? 'دفترك ما زال ينتظر أول وصفة' : 'لم نعثر على هذه الوصفة'}</h3>
              <p>{showFavorites ? 'اضغطي على القلب بجانب أي وصفة لتجديها هنا لاحقاً.' : 'جرّبي كلمة أخرى أو اختاري تصنيفاً مختلفاً.'}</p>
              <button className="mk-secondary-btn" onClick={() => { setSearchTerm(''); setSubmittedQuery(''); setCategory('الكل'); setShowFavorites(false); setLocation('/'); }} data-testid="button-reset-recipes">عرض كل الوصفات</button>
            </div>
          )}
        </section>

        <section className="mk-feature-band mk-animate mk-delay-2" aria-label="نصيحة مطبخ">
          <div>
            <h2>السرّ ليس في السرعة.</h2>
            <p>خذي وقتك في أول خمس دقائق، وستشكرك النكهة في آخر الطبق.</p>
          </div>
          <button className="mk-feature-action" onClick={() => { setCategory('عشاء'); setShowFavorites(false); setLocation('/'); document.getElementById('discover')?.scrollIntoView({ behavior: 'smooth' }); }} data-testid="button-discover-dinner">اكتشفي وصفات العشاء</button>
        </section>
        <footer className="mk-footer">
          <span>أسهل طبخة — وصفات تشبه البيت.</span>
          <span>نطبخها بحب، ونشاركها معك.</span>
        </footer>
      </main>
      {toast && <div className="mk-toast" role="status" data-testid="status-favorite-toast">{toast}</div>}
    </div>
  );
}

function Gardening() {
  const [, setLocation] = useLocation();
  return (
    <div className="mk-app">
      <Header
        onSearch={() => setLocation('/')}
        onFavorites={() => setLocation('/?favorites=1')}
      />
      <GardeningPage />
    </div>
  );
}

function Notebook() {
  const [, setLocation] = useLocation();
  return (
    <div className="mk-app">
      <Header
        onSearch={() => setLocation('/')}
        onFavorites={() => setLocation('/?favorites=1')}
      />
      <NotebookPage />
    </div>
  );
}

function PremiumAdmin() {
  const [, setLocation] = useLocation();
  return (
    <div className="mk-app">
      <Header
        onSearch={() => setLocation('/')}
        onFavorites={() => setLocation('/?favorites=1')}
      />
      <PremiumAdminPage />
    </div>
  );
}

function RecipeDetail() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { favorites, toggleFavorite } = useFavorites();
  const [toast, setToast] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const recipe = recipes.find((item) => item.id === id);
  useEffect(() => {
    const timer = window.setTimeout(() => setIsLoading(false), 300);
    return () => window.clearTimeout(timer);
  }, [id]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);
  if (isLoading) {
    return <div className="mk-app"><Header onSearch={() => setLocation('/')} /><main className="mk-shell mk-detail"><div className="mk-skeleton" style={{ height: 20, width: 130, marginBottom: 30 }} /><div className="mk-detail-layout"><div className="mk-skeleton" style={{ aspectRatio: '.98 / 1' }} /><div><div className="mk-skeleton" style={{ height: 65, width: '80%', margin: '80px 0 18px' }} /><div className="mk-skeleton" style={{ height: 80, width: '100%' }} /></div></div></main></div>;
  }
  if (!recipe) return <NotFound />;
  const isFavorite = favorites.includes(recipe.id);
  const saveRecipe = () => {
    toggleFavorite(recipe.id);
    setToast(isFavorite ? 'أُزيلت الوصفة من دفترك' : 'حُفظت الوصفة في دفترك');
  };
  const shareRecipe = async () => {
    if (navigator.share) {
      await navigator.share({ title: recipe.title, text: recipe.description, url: window.location.href });
    } else {
      await navigator.clipboard?.writeText(window.location.href);
      setToast('نُسخ رابط الوصفة للمشاركة');
    }
  };
  return (
    <div className="mk-app">
      <Header onSearch={() => setLocation('/')} onFavorites={() => setLocation('/?favorites=1')} />
      <main className="mk-shell mk-detail">
        <Link href="/" className="mk-back" data-testid="link-back-home"><ArrowRight size={17} /> العودة إلى الوصفات</Link>
        <div className="mk-detail-layout">
          <div className="mk-animate">
            <img className="mk-detail-image" src={recipe.image} alt={recipe.title} data-testid={`img-detail-${recipe.id}`} />
          </div>
          <div className="mk-detail-info mk-animate mk-delay-1">
            <div className="mk-kicker"><span className="mk-kicker-line" /> {recipe.categoryLabel}</div>
            <h1 data-testid={`text-detail-title-${recipe.id}`}>{recipe.title}</h1>
            <p className="mk-detail-intro" data-testid="text-detail-description">{recipe.description}</p>
            <div className="mk-detail-actions">
              <button className="mk-primary-btn" onClick={saveRecipe} data-testid="button-detail-favorite">
                <Heart size={17} fill={isFavorite ? 'currentColor' : 'none'} /> {isFavorite ? 'محفوظة في دفتري' : 'احفظيها لوقت لاحق'}
              </button>
              <button className="mk-secondary-btn" onClick={shareRecipe} data-testid="button-share-recipe"><Share2 size={17} /> مشاركة</button>
            </div>
            <div className="mk-info-strip" data-testid="status-recipe-info">
              <div className="mk-info-item"><Clock3 size={19} /><span><small>الوقت</small><strong>{recipe.time}</strong></span></div>
              <div className="mk-info-item"><UsersRound size={19} /><span><small>يكفي</small><strong>{recipe.servings}</strong></span></div>
              <div className="mk-info-item"><ChefHat size={19} /><span><small>المستوى</small><strong>{recipe.difficulty}</strong></span></div>
            </div>
          </div>
        </div>
        <div className="mk-detail-layout" style={{ marginTop: 4 }}>
          <section className="mk-ingredients">
            <h2 className="mk-detail-section-title">المقادير</h2>
            {recipe.spiceNote && (
              <div className="mk-spice-note" role="note" data-testid="status-spice-note">
                <Sparkles size={18} />
                <div>
                  <strong>ملاحظة البهارات</strong>
                  <p>{recipe.spiceNote}</p>
                </div>
              </div>
            )}
            <ul className="mk-ingredient-list" data-testid="list-ingredients">
              {recipe.ingredients.map((ingredient) => <li className="mk-ingredient" key={ingredient.name}><span>{ingredient.name}</span><span>{ingredient.amount}</span></li>)}
            </ul>
          </section>
          <section className="mk-steps">
            <h2 className="mk-detail-section-title">الطريقة</h2>
            <div data-testid="list-steps">
              {recipe.steps.map((step, index) => <div className="mk-step" key={step}><span className="mk-step-number">{index + 1}</span><p>{step}</p></div>)}
            </div>
          </section>
        </div>
        <div style={{ marginTop: 36 }}>
          <button className="mk-secondary-btn" onClick={() => setLocation('/')} data-testid="button-detail-home"><HomeIcon size={17} /> تصفّح وصفات أخرى</button>
        </div>
      </main>
      {toast && <div className="mk-toast" role="status" data-testid="status-detail-toast">{toast}</div>}
    </div>
  );
}

function NotFound() {
  const [, setLocation] = useLocation();
  return (
    <div className="mk-app">
      <Header onSearch={() => setLocation('/')} />
      <main className="mk-shell mk-empty" style={{ marginTop: 80, maxWidth: 600 }}>
        <ChefHat className="mk-empty-icon" size={38} />
        <h3>هذه الصفحة ليست على النار الآن</h3>
        <p>ربما تغيّر رابط الوصفة. لنعد إلى المطبخ ونختار شيئاً شهياً.</p>
        <button className="mk-primary-btn" onClick={() => setLocation('/')} data-testid="button-not-found-home">العودة إلى الرئيسية</button>
      </main>
    </div>
  );
}

function SignInPage() {
  return (
    <div className="mk-auth-page">
      <SignIn
        routing="path"
        path={`${basePath}/sign-in`}
        signUpUrl={`${basePath}/sign-up`}
      />
    </div>
  );
}

function SignUpPage() {
  return (
    <div className="mk-auth-page">
      <SignUp
        routing="path"
        path={`${basePath}/sign-up`}
        signInUrl={`${basePath}/sign-in`}
      />
    </div>
  );
}

function Router() {
  return (
    // Keep a shared shell (sidebar, navbar) outside the boundary so it
    // survives a page crash.
    <RoutedErrorBoundary>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/notebook" component={Notebook} />
        <Route path="/gardening" component={Gardening} />
        <Route path="/calories" component={CaloriesPage} />
        <Route path="/premium-admin" component={PremiumAdmin} />
        <Route path="/recipe/:id" component={RecipeDetail} />
        <Route component={NotFound} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const previousUserId = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (previousUserId.current !== undefined && previousUserId.current !== userId) {
        queryClient.clear();
      }
      previousUserId.current = userId;
    });
    return unsubscribe;
  }, [addListener]);

  return null;
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  const stripBase = (path: string) => (
    basePath && path.startsWith(basePath)
      ? path.slice(basePath.length) || '/'
      : path
  );

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: {
          start: {
            title: 'أهلاً بعودتك',
            subtitle: 'سجّلي الدخول لمتابعة أسهل طبخة',
          },
        },
        signUp: {
          start: {
            title: 'أنشئي حسابك في أسهل طبخة',
            subtitle: 'احفظي وصفاتك واسألي مساعد الطبخ',
          },
        },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <ClerkQueryClientCacheInvalidator />
      <CalorieOnboarding />
      <Switch>
        {/* The optional wildcard is required for Clerk OAuth callback paths. */}
        <Route path="/sign-in/*?" component={SignInPage} />
        <Route path="/sign-up/*?" component={SignUpPage} />
        <Route component={Router} />
      </Switch>
    </ClerkProvider>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={basePath}>
          <ClerkProviderWithRoutes />
        </WouterRouter>
        <InstallAppPrompt />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
