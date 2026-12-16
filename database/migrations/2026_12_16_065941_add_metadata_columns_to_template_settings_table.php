<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('template_settings', function (Blueprint $table): void {
            $table->string('name', 120)->nullable()->after('template_id');
            $table->string('category', 30)->nullable()->after('name');
            $table->string('layout', 30)->nullable()->after('category');
            $table->boolean('variant')->nullable()->after('layout');
            $table->string('blurb', 500)->nullable()->after('variant');
            $table->string('tag1', 50)->nullable()->after('blurb');
            $table->string('tag2', 50)->nullable()->after('tag1');
            $table->string('badge', 40)->nullable()->after('tag2');
            $table->string('brand_color', 20)->nullable()->after('badge');
            $table->string('product_label', 40)->nullable()->after('brand_color');
            $table->boolean('is_deleted')->default(false)->after('is_active');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('template_settings', function (Blueprint $table): void {
            $table->dropColumn([
                'name',
                'category',
                'layout',
                'variant',
                'blurb',
                'tag1',
                'tag2',
                'badge',
                'brand_color',
                'product_label',
                'is_deleted',
            ]);
        });
    }
};
