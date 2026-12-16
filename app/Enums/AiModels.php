<?php

namespace App\Enums;

enum AiModels: string
{
  // case OPENAI_SMALL = 'gpt-5-nano'; //Deprecated model
  case OPENAI_MEDIUM = 'gpt-6-luna';
  // case OPENAI_LARGE = 'gpt-5.6-luna';

  static function small(): string
  {
    // return self::OPENAI_SMALL->value;
    return self::OPENAI_MEDIUM->value;
  }

  static function medium(): string
  {
    return self::OPENAI_MEDIUM->value;
  }

  static function large(): string
  {
    return self::OPENAI_MEDIUM->value;
    // return self::OPENAI_LARGE->value;
  }
}
