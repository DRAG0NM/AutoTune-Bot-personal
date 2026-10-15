#ifndef TEST_STM32F10X_H
#define TEST_STM32F10X_H
#include <stdint.h>
typedef struct { uint32_t SR, DR, txEnabled; } USART_TypeDef;
#define USART_FLAG_RXNE 0x20u
#define USART_FLAG_ORE 0x08u
#define USART_FLAG_FE 0x02u
#define USART_FLAG_NE 0x04u
#define USART_FLAG_PE 0x01u
#define USART_IT_RXNE 1
#define USART_IT_TXE 2
#define ENABLE 1
#define DISABLE 0
#define SET 1
void USART_ITConfig(USART_TypeDef *uart, int interrupt, int enable);
int USART_GetITStatus(USART_TypeDef *uart, int interrupt);
#endif
