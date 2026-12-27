/**
 * Bộ icon chung của DMKLab: Phosphor Icons kiểu Duotone (hai tông màu), nét Bold cho mũi tên/dấu nhỏ.
 * Giữ đúng tên icon cũ (Sparkles, ChevronRight, ...) để các trang chỉ cần đổi đường import.
 * Muốn đổi kiểu icon cho cả web thì sửa bảng dưới đây.
 */
import React from "react";
import type { IconType } from "react-icons";
import {
  PiArrowClockwiseBold,
  PiArrowCounterClockwiseBold,
  PiArrowLeftBold,
  PiArrowLineDownBold,
  PiArrowRightBold,
  PiArrowUpLight,
  PiArrowDownLight,
  PiArrowsClockwiseBold,
  PiArrowsInSimpleBold,
  PiArrowsOutSimpleBold,
  PiArrowSquareOutBold,
  PiAtomDuotone,
  PiBellSimpleDuotone,
  PiBookBookmarkDuotone,
  PiBookmarkSimpleDuotone,
  PiBookOpenDuotone,
  PiBookOpenTextDuotone,
  PiBrainDuotone,
  PiBriefcaseDuotone,
  PiBuildingsDuotone,
  PiCalculatorDuotone,
  PiCalendarBlankDuotone,
  PiCalendarDotsDuotone,
  PiCaretDownBold,
  PiCaretLeftBold,
  PiCaretRightBold,
  PiChalkboardTeacherDuotone,
  PiChartBarDuotone,
  PiChartLineUpDuotone,
  PiChatTeardropTextDuotone,
  PiCheckBold,
  PiCheckCircleDuotone,
  PiClipboardTextDuotone,
  PiClockCounterClockwiseDuotone,
  PiClockDuotone,
  PiCloudArrowUpDuotone,
  PiCommandBold,
  PiCompassDuotone,
  PiCopyDuotone,
  PiCornersOutBold,
  PiCubeDuotone,
  PiCursorDuotone,
  PiDatabaseDuotone,
  PiDeviceMobileDuotone,
  PiDeviceTabletDuotone,
  PiDownloadSimpleBold,
  PiEnvelopeSimpleDuotone,
  PiEyeDuotone,
  PiEyeSlashDuotone,
  PiFileTextDuotone,
  PiFileVideoDuotone,
  PiFileXlsDuotone,
  PiFireDuotone,
  PiFolderStarDuotone,
  PiFunnelSimpleDuotone,
  PiGearSixDuotone,
  PiGlobeHemisphereEastDuotone,
  PiGraduationCapDuotone,
  PiGraphDuotone,
  PiHardDrivesDuotone,
  PiHeartDuotone,
  PiHighlighterCircleDuotone,
  PiHouseDuotone,
  PiInfoDuotone,
  PiKeyboardDuotone,
  PiKeyDuotone,
  PiLaptopDuotone,
  PiLightbulbDuotone,
  PiLightningDuotone,
  PiLightningSlashDuotone,
  PiListBold,
  PiListChecksDuotone,
  PiLockKeyDuotone,
  PiLockSimpleDuotone,
  PiMagnifyingGlassDuotone,
  PiMagnifyingGlassMinusDuotone,
  PiMagnifyingGlassPlusDuotone,
  PiMapPinDuotone,
  PiMedalDuotone,
  PiMoonStarsDuotone,
  PiPaperPlaneTiltDuotone,
  PiPauseDuotone,
  PiPencilSimpleLineDuotone,
  PiPhoneDuotone,
  PiPlayCircleDuotone,
  PiPlayDuotone,
  PiPlusBold,
  PiPlusCircleDuotone,
  PiPresentationChartDuotone,
  PiPrinterDuotone,
  PiPulseDuotone,
  PiQrCodeDuotone,
  PiQuestionDuotone,
  PiRobotDuotone,
  PiSealCheckDuotone,
  PiShareNetworkDuotone,
  PiShieldCheckDuotone,
  PiShieldDuotone,
  PiShieldWarningDuotone,
  PiSidebarDuotone,
  PiSidebarSimpleDuotone,
  PiSignInDuotone,
  PiSignOutDuotone,
  PiSlidersDuotone,
  PiSlidersHorizontalDuotone,
  PiSparkleDuotone,
  PiSpeakerHighDuotone,
  PiSpeakerSlashDuotone,
  PiSquaresFourDuotone,
  PiStackDuotone,
  PiStackSimpleDuotone,
  PiSubtitlesDuotone,
  PiSunDuotone,
  PiTargetDuotone,
  PiTextAaDuotone,
  PiThumbsUpDuotone,
  PiTrashDuotone,
  PiTrendUpBold,
  PiUploadSimpleBold,
  PiUserCheckDuotone,
  PiUserDuotone,
  PiUsersThreeDuotone,
  PiVideoCameraDuotone,
  PiWarningCircleDuotone,
  PiWarningDuotone,
  PiXBold,
  PiXCircleDuotone,
} from "react-icons/pi";

export type IconProps = React.SVGAttributes<SVGElement> & {
  size?: string | number;
  title?: string;
  /** Không dùng với Phosphor; giữ để mã cũ truyền vào không lỗi. */
  strokeWidth?: string | number;
  absoluteStrokeWidth?: boolean;
};

// Phosphor tô bằng fill: bỏ các lớp fill-* (vốn dùng để tô ruột icon nét) để không bị đặc kín.
const FILL_CLASS = /(^|\s)(?:[a-z-]+:)*fill-\S+/g;

function make(Icon: IconType, name: string) {
  const Wrapped = ({ size = 24, className, ...props }: IconProps) => {
    const rest = { ...props };
    delete rest.strokeWidth;
    delete rest.absoluteStrokeWidth;
    // Icon đứng cạnh chữ chỉ để trang trí: ẩn với trình đọc màn hình, trừ khi được đặt nhãn riêng.
    const labelled = rest["aria-label"] || rest.title || rest["aria-labelledby"];
    return (
      <Icon
        size={size}
        aria-hidden={labelled ? undefined : true}
        className={className?.replace(FILL_CLASS, " ").trim()}
        {...rest}
      />
    );
  };
  Wrapped.displayName = name;
  return Wrapped;
}

export const Activity = make(PiPulseDuotone, "Activity");
export const AlertCircle = make(PiWarningCircleDuotone, "AlertCircle");
export const AlertTriangle = make(PiWarningDuotone, "AlertTriangle");
export const ArrowDownToLine = make(PiArrowLineDownBold, "ArrowDownToLine");
export const ArrowLeft = make(PiArrowLeftBold, "ArrowLeft");
export const ArrowRight = make(PiArrowRightBold, "ArrowRight");
export const ArrowUp = make(PiArrowUpLight, "ArrowUp");
export const ArrowDown = make(PiArrowDownLight, "ArrowDown");
export const Atom = make(PiAtomDuotone, "Atom");
export const Award = make(PiMedalDuotone, "Award");
export const BarChart3 = make(PiChartBarDuotone, "BarChart3");
export const Bell = make(PiBellSimpleDuotone, "Bell");
export const Bookmark = make(PiBookmarkSimpleDuotone, "Bookmark");
export const BookMarked = make(PiBookBookmarkDuotone, "BookMarked");
export const BookOpen = make(PiBookOpenDuotone, "BookOpen");
export const BookOpenText = make(PiBookOpenTextDuotone, "BookOpenText");
export const Bot = make(PiRobotDuotone, "Bot");
export const Box = make(PiCubeDuotone, "Box");
export const BrainCircuit = make(PiBrainDuotone, "BrainCircuit");
export const Briefcase = make(PiBriefcaseDuotone, "Briefcase");
export const Building2 = make(PiBuildingsDuotone, "Building2");
export const Calculator = make(PiCalculatorDuotone, "Calculator");
export const Calendar = make(PiCalendarBlankDuotone, "Calendar");
export const CalendarDays = make(PiCalendarDotsDuotone, "CalendarDays");
export const ChartNoAxesCombined = make(PiChartLineUpDuotone, "ChartNoAxesCombined");
export const Check = make(PiCheckBold, "Check");
export const CheckCircle = make(PiCheckCircleDuotone, "CheckCircle");
export const CheckCircle2 = make(PiCheckCircleDuotone, "CheckCircle2");
export const ChevronDown = make(PiCaretDownBold, "ChevronDown");
export const ChevronLeft = make(PiCaretLeftBold, "ChevronLeft");
export const ChevronRight = make(PiCaretRightBold, "ChevronRight");
export const ClipboardList = make(PiClipboardTextDuotone, "ClipboardList");
export const Clock = make(PiClockDuotone, "Clock");
export const CloudUpload = make(PiCloudArrowUpDuotone, "CloudUpload");
export const Command = make(PiCommandBold, "Command");
export const Compass = make(PiCompassDuotone, "Compass");
export const Copy = make(PiCopyDuotone, "Copy");
export const Database = make(PiDatabaseDuotone, "Database");
export const Download = make(PiDownloadSimpleBold, "Download");
export const Edit3 = make(PiPencilSimpleLineDuotone, "Edit3");
export const ExternalLink = make(PiArrowSquareOutBold, "ExternalLink");
export const Eye = make(PiEyeDuotone, "Eye");
export const EyeOff = make(PiEyeSlashDuotone, "EyeOff");
export const FileCheck = make(PiSealCheckDuotone, "FileCheck");
export const FileSpreadsheet = make(PiFileXlsDuotone, "FileSpreadsheet");
export const FileText = make(PiFileTextDuotone, "FileText");
export const FileVideo = make(PiFileVideoDuotone, "FileVideo");
export const Filter = make(PiFunnelSimpleDuotone, "Filter");
export const Flame = make(PiFireDuotone, "Flame");
export const FolderHeart = make(PiFolderStarDuotone, "FolderHeart");
export const Globe = make(PiGlobeHemisphereEastDuotone, "Globe");
export const GraduationCap = make(PiGraduationCapDuotone, "GraduationCap");
export const HardDrive = make(PiHardDrivesDuotone, "HardDrive");
export const Heart = make(PiHeartDuotone, "Heart");
export const HelpCircle = make(PiQuestionDuotone, "HelpCircle");
export const Highlighter = make(PiHighlighterCircleDuotone, "Highlighter");
export const History = make(PiClockCounterClockwiseDuotone, "History");
export const Home = make(PiHouseDuotone, "Home");
export const Info = make(PiInfoDuotone, "Info");
export const Key = make(PiKeyDuotone, "Key");
export const Keyboard = make(PiKeyboardDuotone, "Keyboard");
export const Laptop = make(PiLaptopDuotone, "Laptop");
export const Layers = make(PiStackDuotone, "Layers");
export const Layers3 = make(PiStackSimpleDuotone, "Layers3");
export const LayoutDashboard = make(PiSquaresFourDuotone, "LayoutDashboard");
export const Lightbulb = make(PiLightbulbDuotone, "Lightbulb");
export const ListChecks = make(PiListChecksDuotone, "ListChecks");
export const Lock = make(PiLockSimpleDuotone, "Lock");
export const LockKeyhole = make(PiLockKeyDuotone, "LockKeyhole");
export const LogIn = make(PiSignInDuotone, "LogIn");
export const LogOut = make(PiSignOutDuotone, "LogOut");
export const Mail = make(PiEnvelopeSimpleDuotone, "Mail");
export const MapPin = make(PiMapPinDuotone, "MapPin");
export const Maximize = make(PiCornersOutBold, "Maximize");
export const Maximize2 = make(PiArrowsOutSimpleBold, "Maximize2");
export const Menu = make(PiListBold, "Menu");
export const MessageSquare = make(PiChatTeardropTextDuotone, "MessageSquare");
export const Minimize2 = make(PiArrowsInSimpleBold, "Minimize2");
export const Moon = make(PiMoonStarsDuotone, "Moon");
export const MousePointer = make(PiCursorDuotone, "MousePointer");
export const Network = make(PiGraphDuotone, "Network");
export const PanelLeftClose = make(PiSidebarSimpleDuotone, "PanelLeftClose");
export const PanelLeftOpen = make(PiSidebarDuotone, "PanelLeftOpen");
export const Pause = make(PiPauseDuotone, "Pause");
export const Phone = make(PiPhoneDuotone, "Phone");
export const Play = make(PiPlayDuotone, "Play");
export const PlayCircle = make(PiPlayCircleDuotone, "PlayCircle");
export const Plus = make(PiPlusBold, "Plus");
export const PlusCircle = make(PiPlusCircleDuotone, "PlusCircle");
export const Presentation = make(PiPresentationChartDuotone, "Presentation");
export const Printer = make(PiPrinterDuotone, "Printer");
export const QrCode = make(PiQrCodeDuotone, "QrCode");
export const RefreshCw = make(PiArrowsClockwiseBold, "RefreshCw");
export const RotateCcw = make(PiArrowCounterClockwiseBold, "RotateCcw");
export const RotateCw = make(PiArrowClockwiseBold, "RotateCw");
export const School = make(PiChalkboardTeacherDuotone, "School");
export const Search = make(PiMagnifyingGlassDuotone, "Search");
export const Send = make(PiPaperPlaneTiltDuotone, "Send");
export const Server = make(PiHardDrivesDuotone, "Server");
export const Settings = make(PiGearSixDuotone, "Settings");
export const Share2 = make(PiShareNetworkDuotone, "Share2");
export const Shield = make(PiShieldDuotone, "Shield");
export const ShieldAlert = make(PiShieldWarningDuotone, "ShieldAlert");
export const ShieldCheck = make(PiShieldCheckDuotone, "ShieldCheck");
export const Sliders = make(PiSlidersDuotone, "Sliders");
export const SlidersHorizontal = make(PiSlidersHorizontalDuotone, "SlidersHorizontal");
export const Smartphone = make(PiDeviceMobileDuotone, "Smartphone");
export const Sparkles = make(PiSparkleDuotone, "Sparkles");
export const Subtitles = make(PiSubtitlesDuotone, "Subtitles");
export const Sun = make(PiSunDuotone, "Sun");
export const Tablet = make(PiDeviceTabletDuotone, "Tablet");
export const Target = make(PiTargetDuotone, "Target");
export const ThumbsUp = make(PiThumbsUpDuotone, "ThumbsUp");
export const Trash2 = make(PiTrashDuotone, "Trash2");
export const TrendingUp = make(PiTrendUpBold, "TrendingUp");
export const TriangleAlert = make(PiWarningDuotone, "TriangleAlert");
export const Type = make(PiTextAaDuotone, "Type");
export const Upload = make(PiUploadSimpleBold, "Upload");
export const User = make(PiUserDuotone, "User");
export const UserCheck = make(PiUserCheckDuotone, "UserCheck");
export const Users = make(PiUsersThreeDuotone, "Users");
export const Video = make(PiVideoCameraDuotone, "Video");
export const Volume2 = make(PiSpeakerHighDuotone, "Volume2");
export const VolumeX = make(PiSpeakerSlashDuotone, "VolumeX");
export const X = make(PiXBold, "X");
export const XCircle = make(PiXCircleDuotone, "XCircle");
export const Zap = make(PiLightningDuotone, "Zap");
export const ZapOff = make(PiLightningSlashDuotone, "ZapOff");
export const ZoomIn = make(PiMagnifyingGlassPlusDuotone, "ZoomIn");
export const ZoomOut = make(PiMagnifyingGlassMinusDuotone, "ZoomOut");
