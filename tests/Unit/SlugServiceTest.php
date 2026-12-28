<?php

namespace Tests\Unit;

use App\Models\Site;
use App\Models\User;
use App\Services\SlugService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SlugServiceTest extends TestCase
{
    use RefreshDatabase;

    public function test_generates_clean_slug_with_random_alphanumeric_suffix_from_business_name(): void
    {
        $service = new SlugService;

        $this->assertMatchesRegularExpression('/^dapur-bu-sari-[a-z0-9]{4}$/', $service->generateUniqueSlug('Dapur Bu Sari!'));
        $this->assertMatchesRegularExpression('/^usaha-[a-z0-9]{4}$/', $service->generateUniqueSlug(''));
        $this->assertMatchesRegularExpression('/^usaha-[a-z0-9]{4}$/', $service->generateUniqueSlug('---!!!###'));
    }

    public function test_avoids_reserved_slugs(): void
    {
        $service = new SlugService;

        foreach (['INAmikro' => 'inamikro', 'Login' => 'login', 'Studio' => 'studio', 'API' => 'api', 'Admin' => 'admin', 'Storage' => 'storage'] as $input => $base) {
            $generated = $service->generateUniqueSlug($input);

            $this->assertNotSame($base, $generated);
            $this->assertNotContains($generated, SlugService::RESERVED_SLUGS);
            $this->assertMatchesRegularExpression('/^'.preg_quote($base, '/').'-[a-z0-9]{4}$/', $generated);
        }
    }

    public function test_builds_canonical_inamikro_public_url(): void
    {
        $this->assertSame('/inamikro/budispeed-car-rent', SlugService::publicPath('budispeed-car-rent'));
        $this->assertSame(rtrim(url('/inamikro'), '/'), SlugService::publicBaseUrl());
        $this->assertSame(url('/inamikro/budispeed-car-rent'), SlugService::publicUrl('budispeed-car-rent'));
    }

    public function test_generates_unique_random_slugs_for_same_business_name_without_colliding_with_existing_records(): void
    {
        $service = new SlugService;

        $firstSlug = $service->generateUniqueSlug('Kopi Senja');
        $firstUser = User::factory()->create([
            'business_name' => 'Kopi Senja',
            'slug' => $firstSlug,
        ]);

        Site::factory()->for($firstUser)->create([
            'slug' => $firstSlug,
        ]);

        $secondSlug = $service->generateUniqueSlug('Kopi Senja');

        $this->assertMatchesRegularExpression('/^kopi-senja-[a-z0-9]{4}$/', $firstSlug);
        $this->assertMatchesRegularExpression('/^kopi-senja-[a-z0-9]{4}$/', $secondSlug);
        $this->assertNotSame($firstSlug, $secondSlug);
    }

    public function test_truncates_very_long_business_names_while_preserving_random_suffix(): void
    {
        $service = new SlugService;
        $longName = str_repeat('Warung Nusantara Jaya ', 10);
        $generated = $service->generateUniqueSlug($longName);

        $this->assertLessThanOrEqual(100, strlen($generated));
        $this->assertMatchesRegularExpression('/^[a-z0-9-]+-[a-z0-9]{4}$/', $generated);
    }
}
