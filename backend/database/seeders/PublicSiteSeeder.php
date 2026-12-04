<?php

namespace Database\Seeders;

use App\Models\PublicFeature;
use App\Models\PublicSiteSetting;
use Illuminate\Database\Seeder;

class PublicSiteSeeder extends Seeder
{
    public function run(): void
    {
        $settings = [
            ['key' => 'hero_badge', 'value_en' => 'SMART ATTENDANCE FOR EVERY CLASS', 'value_kh' => 'ប្រព័ន្ធវត្តមានឆ្លាតវៃសម្រាប់គ្រប់ថ្នាក់'],
            ['key' => 'hero_title', 'value_en' => 'Attendance that runs itself.', 'value_kh' => 'គ្រប់គ្រងវត្តមានបានយ៉ាងឆ្លាតវៃ។'],
            ['key' => 'hero_subtitle', 'value_en' => 'Teachers start a class session, students scan a live QR code, and attendance is ready to review.', 'value_kh' => 'គ្រូចាប់ផ្តើមវគ្គសិក្សា និស្សិតស្កេន QR កូដសកម្ម ហើយអាចពិនិត្យវត្តមានបានភ្លាមៗ។'],
            ['key' => 'show_live_stats', 'value_en' => 'true', 'value_kh' => 'true'],
            ['key' => 'maintenance_mode', 'value_en' => 'false', 'value_kh' => 'false'],
        ];

        foreach ($settings as $setting) {
            PublicSiteSetting::query()->firstOrCreate(['key' => $setting['key']], $setting);
        }

        $features = [
            [
                'icon' => 'QrCode', 'title_en' => 'Dynamic Rotating QR', 'title_kh' => 'QR កូដប្តូរជាបន្តបន្ទាប់',
                'description_en' => 'Create live class sessions with a QR code that refreshes while attendance is open.',
                'description_kh' => 'បង្កើតវគ្គសិក្សាសកម្មជាមួយ QR កូដដែលប្តូរថ្មីនៅពេលបើកកត់ត្រាវត្តមាន។',
                'badge_en' => 'Live check-in', 'badge_kh' => 'ចុះវត្តមានផ្ទាល់', 'sort_order' => 1, 'is_active' => true,
            ],
            [
                'icon' => 'MapPin', 'title_en' => 'GPS Geofencing', 'title_kh' => 'ការផ្ទៀងផ្ទាត់ទីតាំង GPS',
                'description_en' => 'Check-ins can be verified against the classroom location configured for the class.',
                'description_kh' => 'អាចផ្ទៀងផ្ទាត់ការចុះវត្តមានតាមទីតាំងថ្នាក់រៀនដែលបានកំណត់។',
                'badge_en' => 'Location check', 'badge_kh' => 'ពិនិត្យទីតាំង', 'sort_order' => 2, 'is_active' => true,
            ],
            [
                'icon' => 'Smartphone', 'title_en' => 'Device Binding', 'title_kh' => 'ការភ្ជាប់ឧបករណ៍',
                'description_en' => 'Optional device controls help schools apply their attendance policies during check-in.',
                'description_kh' => 'ការគ្រប់គ្រងឧបករណ៍ជាជម្រើស ជួយសាលាអនុវត្តគោលការណ៍វត្តមានពេលចុះឈ្មោះ។',
                'badge_en' => 'School policy', 'badge_kh' => 'គោលការណ៍សាលា', 'sort_order' => 3, 'is_active' => true,
            ],
        ];

        foreach ($features as $feature) {
            PublicFeature::query()->firstOrCreate(['icon' => $feature['icon']], $feature);
        }
    }
}
