<?php

namespace Database\Factories;

use App\Models\Site;
use App\Models\SiteReport;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SiteReport>
 */
class SiteReportFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'site_id' => Site::factory()->published(),
            'reason_category' => 'penipuan',
            'description' => 'Tautan pembayaran mengarah ke halaman yang mencurigakan.',
            'reporter_contact' => fake()->safeEmail(),
            'reporter_ip' => fake()->ipv4(),
            'status' => 'open',
            'admin_note' => null,
            'reviewed_by' => null,
            'reviewed_at' => null,
        ];
    }
}
