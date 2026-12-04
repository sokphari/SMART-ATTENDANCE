<?php

namespace Tests\Feature\Api;

use App\Enums\UserRole;
use App\Models\DemoRequest;
use App\Models\PublicFeature;
use App\Models\PublicPartner;
use App\Models\PublicSiteSetting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class PublicSiteApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withServerVariables(['REMOTE_ADDR' => '198.51.100.'.random_int(1, 254)]);
    }

    public function test_landing_config_returns_only_active_content_and_real_stats_when_enabled(): void
    {
        PublicSiteSetting::query()->create([
            'key' => 'show_live_stats',
            'value_en' => 'true',
            'value_kh' => 'true',
        ]);
        PublicFeature::query()->create([
            'icon' => 'QrCode', 'title_en' => 'QR', 'title_kh' => 'QR',
            'description_en' => 'Live attendance', 'description_kh' => 'វត្តមានផ្ទាល់',
            'sort_order' => 1, 'is_active' => true,
        ]);
        PublicFeature::query()->create([
            'icon' => 'MapPin', 'title_en' => 'Hidden', 'title_kh' => 'លាក់',
            'description_en' => 'Hidden feature', 'description_kh' => 'មុខងារលាក់',
            'sort_order' => 2, 'is_active' => false,
        ]);
        PublicPartner::query()->create(['name' => 'Visible School', 'is_active' => true]);
        PublicPartner::query()->create(['name' => 'Hidden School', 'is_active' => false]);

        $this->getJson('/api/public/landing-config')
            ->assertOk()
            ->assertJsonPath('data.settings.show_live_stats.en', 'true')
            ->assertJsonPath('data.features_configured', true)
            ->assertJsonCount(1, 'data.features')
            ->assertJsonPath('data.features.0.title_en', 'QR')
            ->assertJsonCount(1, 'data.partners')
            ->assertJsonPath('data.partners.0.name', 'Visible School')
            ->assertJsonPath('data.live_stats.students', 0)
            ->assertJsonPath('data.live_stats.teachers', 0)
            ->assertJsonPath('data.live_stats.departments', 0)
            ->assertJsonPath('data.live_stats.classrooms', 0);
    }

    public function test_landing_config_omits_live_stats_when_disabled(): void
    {
        PublicSiteSetting::query()->create([
            'key' => 'show_live_stats',
            'value_en' => 'false',
            'value_kh' => 'false',
        ]);

        $this->getJson('/api/public/landing-config')
            ->assertOk()
            ->assertJsonPath('data.live_stats', null);
    }

    public function test_public_health_reports_database_connection(): void
    {
        $this->getJson('/api/public/health')
            ->assertOk()
            ->assertJsonPath('status', 'online')
            ->assertJsonStructure(['status', 'timestamp']);
    }

    public function test_public_demo_request_is_validated_and_saved_as_new_lead(): void
    {
        $payload = [
            'school_name' => 'Example School',
            'contact_name' => 'Dara Chan',
            'role' => 'Administrator',
            'phone_or_telegram' => '@dara_chan',
            'student_count' => 450,
        ];

        $this->postJson('/api/public/demo-requests', $payload)
            ->assertCreated()
            ->assertJsonStructure(['message', 'data' => ['id']]);

        $this->assertDatabaseHas('demo_requests', [
            ...$payload,
            'status' => 'new',
            'notes' => null,
        ]);

        $this->postJson('/api/public/demo-requests', [])->assertUnprocessable();
    }

    public function test_public_site_management_requires_admin_and_admin_can_update_content_and_leads(): void
    {
        $this->getJson('/api/admin/public-site/settings')->assertUnauthorized();

        Sanctum::actingAs(User::factory()->create(['role' => UserRole::Teacher->value]));
        $this->getJson('/api/admin/public-site/settings')->assertForbidden();

        Sanctum::actingAs(User::factory()->admin()->create());

        $this->putJson('/api/admin/public-site/settings', [
            'settings' => [[
                'key' => 'hero_title',
                'value_en' => 'Welcome',
                'value_kh' => 'សូមស្វាគមន៍',
            ]],
        ])->assertOk()->assertJsonPath('data.0.value_en', 'Welcome');

        $feature = $this->postJson('/api/admin/public-site/features', [
            'icon' => 'QrCode',
            'title_en' => 'Rotating QR',
            'title_kh' => 'QR ប្តូរថ្មី',
            'description_en' => 'Fresh QR tokens',
            'description_kh' => 'QR ថ្មី',
            'sort_order' => 1,
            'is_active' => true,
        ])->assertCreated()->json('data');

        $this->putJson('/api/admin/public-site/features/'.$feature['id'], ['is_active' => false])
            ->assertOk()->assertJsonPath('data.is_active', false);

        $lead = DemoRequest::query()->create([
            'school_name' => 'Example School',
            'contact_name' => 'Dara Chan',
            'role' => 'Administrator',
            'phone_or_telegram' => '@dara_chan',
            'student_count' => 450,
            'status' => 'new',
        ]);

        $this->patchJson('/api/admin/public-site/leads/'.$lead->id, [
            'status' => 'contacted',
            'notes' => 'Call next week',
        ])->assertOk()->assertJsonPath('data.status', 'contacted')->assertJsonPath('data.notes', 'Call next week');
    }
}
